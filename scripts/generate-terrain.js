/**
 * Terrain generator: bakes the hero map's heightmap from USGS 3DEP elevation
 * data, so the site and its build never fetch terrain over the network.
 *
 * Usage: node scripts/generate-terrain.js [--preview <file.png>]
 *   e.g. npm run terrain -- --preview /tmp/terrain-preview.png
 *
 * Source: USGS National Map 3D Elevation Program (3DEP), public domain. The
 * home page credits it in its footer note ("Elevation: USGS 3DEP").
 *
 * It requests the crop below from the 3DEP ImageServer at 4× the target size
 * as float32 metres, averages it down to the target size, and writes:
 *   - src/assets/terrain/heightmap.webp: lossless WebP, whole metres split
 *     into a high byte (R) and low byte (G)
 *   - src/assets/terrain/terrain.json: the crop, image size, elevation range
 *     and km-per-degree factors the camera and renderer project with
 *
 * Re-run it only when the crop or width changes, then re-run
 * `npm run poster` (the posters are captured from this terrain).
 * `--preview` also writes a plain greyscale PNG for eyeballing the crop.
 */

import sharp from "sharp";
import { Buffer } from "buffer";
import { writeFileSync, mkdirSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, "..", "src/assets/terrain");

// Colorado's mountains and the Front Range cities, plus enough of the
// neighbouring states that the landscape runs off both sides of a wide
// screen; only its far edge fades into the sky
// (east across the plains far enough that the foreground runs past the
// bottom of a phone's map too)
const CROP = { west: -109.6, east: -102.8, south: 35.2, north: 42.7 };
const WIDTH = 412; // heightmap pixels, west to east
const OVERSAMPLE = 4; // download at 4× and average down to limit aliasing
const SERVICE =
  "https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage";

const args = process.argv.slice(2);
const previewArg = args.indexOf("--preview");
const previewPath = previewArg === -1 ? null : args[previewArg + 1];

// The service keeps pixels square in degrees: if the requested size doesn't
// match the box, it silently widens the box. So size the request to match,
// then record the extent the service reports back as the crop.
const HEIGHT = Math.round(
  (WIDTH * (CROP.north - CROP.south)) / (CROP.east - CROP.west),
);
const srcW = WIDTH * OVERSAMPLE;
const srcH = HEIGHT * OVERSAMPLE;
const HEADERS = { "User-Agent": "terrain-build-script/1.0" };

// The service occasionally answers 502; try a few times before giving up
async function fetchWithRetry(url, accept) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const res = await fetch(url, {
        headers: HEADERS,
        signal: AbortSignal.timeout(120_000),
      });
      const type = res.headers.get("content-type") || "";
      if (res.ok && accept(type)) return res;
      console.warn(`Attempt ${attempt}: HTTP ${res.status} (${type})`);
    } catch (error) {
      console.warn(`Attempt ${attempt}: ${error.message}`);
    }
    await new Promise((r) => setTimeout(r, attempt * 3000));
  }
  throw new Error("USGS 3DEP service unavailable, try again later");
}

async function download() {
  const params = new URLSearchParams({
    bbox: [CROP.west, CROP.south, CROP.east, CROP.north].join(","),
    bboxSR: "4326",
    imageSR: "4326",
    size: `${srcW},${srcH}`,
    format: "tiff",
    pixelType: "F32",
    interpolation: "RSP_BilinearInterpolation",
    f: "json",
  });
  // Ask for the image's description first: its extent and a link to it
  const res = await fetchWithRetry(`${SERVICE}?${params}`, (t) =>
    t.includes("json"),
  );
  const job = await res.json();
  if (job.error) throw new Error(`3DEP: ${JSON.stringify(job.error)}`);
  const { xmin, ymin, xmax, ymax } = job.extent;
  const extent = { west: xmin, east: xmax, south: ymin, north: ymax };
  // A small widening is fine (it's recorded); a large one means a bad size
  for (const edge of Object.keys(CROP)) {
    if (Math.abs(extent[edge] - CROP[edge]) > 0.01) {
      throw new Error(
        `3DEP widened the ${edge} edge to ${extent[edge]}; check the size`,
      );
    }
  }
  const image = await fetchWithRetry(job.href, (t) => t.includes("tif"));
  return { tiff: Buffer.from(await image.arrayBuffer()), extent };
}

const { tiff, extent } = await download();

// Equirectangular, scaled at the extent's centre latitude
const centerLat = (extent.north + extent.south) / 2;
const kmPerDegLon = 111.32 * Math.cos((centerLat * Math.PI) / 180);
const kmPerDegLat = 110.57;
const widthKm = (extent.east - extent.west) * kmPerDegLon;
const heightKm = (extent.north - extent.south) * kmPerDegLat;

const { data, info } = await sharp(tiff)
  .raw({ depth: "float" })
  .toBuffer({ resolveWithObject: true });
if (info.width !== srcW || info.height !== srcH) {
  throw new Error(
    `Expected ${srcW}×${srcH}, got ${info.width}×${info.height} from 3DEP`,
  );
}
// Single-band data may decode as identical channels; read the first
const samples = new Float32Array(data.buffer, data.byteOffset, data.length / 4);
const channels = info.channels;

// Average each OVERSAMPLE×OVERSAMPLE block down to one heightmap pixel
const heights = new Float32Array(WIDTH * HEIGHT);
for (let y = 0; y < HEIGHT; y++) {
  for (let x = 0; x < WIDTH; x++) {
    let sum = 0;
    for (let dy = 0; dy < OVERSAMPLE; dy++) {
      for (let dx = 0; dx < OVERSAMPLE; dx++) {
        const v =
          samples[
            ((y * OVERSAMPLE + dy) * srcW + (x * OVERSAMPLE + dx)) * channels
          ];
        if (!(v > 0 && v < 5000)) {
          throw new Error(
            `No-data or out-of-range elevation ${v} at ${x},${y}`,
          );
        }
        sum += v;
      }
    }
    heights[y * WIDTH + x] = sum / OVERSAMPLE ** 2;
  }
}

let min = Infinity;
let max = -Infinity;
for (const h of heights) {
  min = Math.min(min, h);
  max = Math.max(max, h);
}

// Whole metres, high byte in R and low byte in G
const rgb = Buffer.alloc(WIDTH * HEIGHT * 3);
for (let i = 0; i < heights.length; i++) {
  const metres = Math.round(heights[i]);
  rgb[i * 3] = metres >> 8;
  rgb[i * 3 + 1] = metres & 255;
}

mkdirSync(outDir, { recursive: true });
const webp = await sharp(rgb, {
  raw: { width: WIDTH, height: HEIGHT, channels: 3 },
})
  .webp({ lossless: true, effort: 6 })
  .toBuffer();
writeFileSync(join(outDir, "heightmap.webp"), webp);

const meta = {
  source: "USGS 3DEP (3DEPElevation ImageServer), public domain",
  crop: extent,
  width: WIDTH,
  height: HEIGHT,
  encoding: "whole metres; high byte in red, low byte in green",
  minElevation: Math.round(min),
  maxElevation: Math.round(max),
  centerLat,
  kmPerDegLon: Number(kmPerDegLon.toFixed(4)),
  kmPerDegLat,
};
writeFileSync(
  join(outDir, "terrain.json"),
  `${JSON.stringify(meta, null, 2)}\n`,
);

if (previewPath) {
  const grey = Buffer.alloc(WIDTH * HEIGHT);
  for (let i = 0; i < heights.length; i++) {
    grey[i] = Math.round(((heights[i] - min) / (max - min)) * 255);
  }
  await sharp(grey, { raw: { width: WIDTH, height: HEIGHT, channels: 1 } })
    .png()
    .toFile(previewPath);
}

console.log(
  `✓ Heightmap: ${WIDTH}×${HEIGHT} (${widthKm.toFixed(0)}×${heightKm.toFixed(0)} km), ` +
    `${meta.minElevation}–${meta.maxElevation} m, ${(webp.length / 1024).toFixed(1)} KB`,
);
