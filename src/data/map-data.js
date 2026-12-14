// Resorts and cities placed on the hero map. Joins resorts.json with each
// resort's recorded location (src/data/resort-locations.json), the city
// labels (src/data/map-places.json) and the terrain, and fails the build
// when they disagree. Build-time only.

import { resolve } from "path";
import sharp from "sharp";
import resorts from "../../resorts.json";
import locations from "./resort-locations.json";
import places from "./map-places.json";
import terrain from "../assets/terrain/terrain.json";
import posterMeta from "../assets/terrain/poster.json";
import { posterHash } from "./poster-hash.js";
import { slugify, getRankTier } from "../shared.js";
import {
  heightAt,
  createWorld,
  overviewCamera,
  viewProjection,
  project,
  poleFraction,
  labelSide,
} from "../map-camera.js";
import { EDGE, edgeInsideKm } from "../map-style.js";

// Every resort and city must stand on fully drawn terrain, clear of the
// map's soft edge (see EDGE in src/map-style.js)
export const EDGE_MARGIN_KM = EDGE.fade + EDGE.wobble;

/**
 * List every way the resorts, their locations, the city labels and the
 * terrain disagree
 * @param {object[]} resortList - Entries from resorts.json
 * @param {Record<string, {lat: number, lng: number}>} locationMap - By slug
 * @param {object} terrainMeta - src/assets/terrain/terrain.json
 * @param {Record<string, {lat: number, lng: number}>} [placeMap] - Cities
 * @returns {string[]} One message per problem; empty when all is well
 */
export function checkLocations(
  resortList,
  locationMap,
  terrainMeta,
  placeMap = {},
) {
  const problems = [];
  const slugs = new Set(resortList.map((r) => slugify(r.name)));
  const world = createWorld(terrainMeta);
  const clearOfEdge = (label, { lat, lng }) => {
    const [x, , z] = world.toWorld(lat, lng, terrainMeta.minElevation);
    const km = edgeInsideKm(x, z, world);
    if (!(km >= EDGE_MARGIN_KM)) {
      problems.push(
        `${label} is ${km.toFixed(1)} km inside the terrain's edge (minimum ${EDGE_MARGIN_KM} km)`,
      );
    }
  };

  for (const resort of resortList) {
    if (!locationMap[slugify(resort.name)]) {
      problems.push(`${resort.name} has no location in resort-locations.json`);
    }
  }
  for (const [slug, loc] of Object.entries(locationMap)) {
    if (!slugs.has(slug)) {
      problems.push(`Location "${slug}" belongs to no resort in resorts.json`);
      continue;
    }
    clearOfEdge(`Location "${slug}"`, loc);
  }
  for (const [slug, place] of Object.entries(placeMap)) {
    clearOfEdge(`City "${slug}"`, place);
  }
  return problems;
}

const problems = checkLocations(resorts, locations, terrain, places);
if (problems.length) {
  throw new Error(`Hero map data check failed:\n- ${problems.join("\n- ")}`);
}

// Decode the heightmap (whole metres: high byte red, low byte green) so each
// pin can stand on the terrain. The build runs from the project root.
const { data, info } = await sharp(resolve("src/assets/terrain/heightmap.webp"))
  .raw()
  .toBuffer({ resolveWithObject: true });
if (info.width !== terrain.width || info.height !== terrain.height) {
  throw new Error("heightmap.webp doesn't match terrain.json; re-run terrain");
}
const heights = new Float32Array(info.width * info.height);
for (let i = 0; i < heights.length; i++) {
  heights[i] = data[i * info.channels] * 256 + data[i * info.channels + 1];
}
const field = { heights, ...terrain };

/** Resorts with their locations, south to north (the map's screen order) */
export const mapResorts = resorts
  .map((resort) => {
    const slug = slugify(resort.name);
    const { lat, lng } = locations[slug];
    return { resort, slug, lat, lng, elevation: heightAt(field, lat, lng) };
  })
  .sort((a, b) => a.lat - b.lat);

// Where each pin stands in the opening view of both stage shapes, so the
// prerendered markers line up with the poster and the 3D view. Each shape
// exaggerates heights differently, so each has its own world. The opening
// view frames the resorts and cities (elevations rounded as the browser
// reads them back from the markup, so both fit the same camera).
const shapeView = (shape) => {
  const world = createWorld(terrain, shape);
  const points = [
    ...mapResorts.map((r) =>
      world.toWorld(r.lat, r.lng, Math.round(r.elevation)),
    ),
    ...Object.values(places).map((p) =>
      world.toWorld(p.lat, p.lng, Math.round(heightAt(field, p.lat, p.lng))),
    ),
  ];
  const matrix = viewProjection(overviewCamera(world, shape, points));
  return (lat, lng, elevation) =>
    project(matrix, world.toWorld(lat, lng, elevation));
};
const views = { w: shapeView("wide"), n: shapeView("narrow") };
const pct = (n) => (n * 100).toFixed(2);

/**
 * One marker per resort, south to north, with its prerendered position
 * (`--wx/--wy` wide, `--nx/--ny` narrow, in % of the stage), pole height
 * (`--ph`, % of the stage height) and stacking (`--z`, nearer on top)
 */
export const mapPins = (() => {
  const count = resorts.length;
  const pins = mapResorts.map(({ resort, slug, lat, lng, elevation }) => {
    const wide = views.w(lat, lng, elevation);
    const narrow = views.n(lat, lng, elevation);
    const rank = resort.uphillPolicy?.rank ?? count;
    return {
      slug,
      name: resort.name,
      rank,
      tier: getRankTier(rank),
      pass: resort.pass,
      access: String(resort.uphillPolicy?.operationalHoursAccess),
      notOpen: resort.uphillPolicy?.openForSeason === false,
      lat,
      lng,
      elevation: Math.round(elevation),
      depth: wide.depth,
      vars: {
        "--wx": pct(wide.x),
        "--wy": pct(wide.y),
        "--nx": pct(narrow.x),
        "--ny": pct(narrow.y),
        "--ph": pct(poleFraction(resort.uphillPolicy?.rank, count)),
      },
    };
  });
  // Farther pins first, so nearer ones draw on top
  [...pins]
    .sort((a, b) => b.depth - a.depth)
    .forEach((pin, i) => (pin.vars["--z"] = String(i + 1)));
  return pins;
})();

// The posters are captured from the renderer (npm run poster). If anything
// they depend on has changed since, they no longer match the 3D view: fail
// the build, but only warn in the dev server, which the capture runs on.
const currentPoster = posterHash();
if (posterMeta.hash !== currentPoster) {
  const message = `Hero map posters are stale (poster.json has ${posterMeta.hash}, the current files give ${currentPoster}). Run \`npm run poster\` and commit the result.`;
  if (import.meta.env.DEV) console.warn(message);
  else throw new Error(message);
}

const posterFiles = import.meta.glob("../assets/terrain/poster-*.webp", {
  eager: true,
  import: "default",
});

/**
 * The poster for each stage shape and theme: a srcset of the captured widths
 * plus the largest-but-one file's size, for <picture> sources
 */
export const mapPoster = (() => {
  const set = (shape, theme) => {
    const images = posterMeta.widths[shape].map((width) => {
      const image =
        posterFiles[`../assets/terrain/poster-${shape}-${theme}-${width}.webp`];
      if (!image) {
        throw new Error(
          `Missing poster-${shape}-${theme}-${width}.webp; run npm run poster`,
        );
      }
      return image;
    });
    return {
      srcset: images.map((img) => `${img.src} ${img.width}w`).join(", "),
      src: images[0].src,
      width: images[0].width,
      height: images[0].height,
    };
  };
  return {
    wide: { light: set("wide", "light"), dark: set("wide", "dark") },
    narrow: { light: set("narrow", "light"), dark: set("narrow", "dark") },
  };
})();

/**
 * City labels for orientation (Denver, Boulder, Colorado Springs), with
 * prerendered positions like the pins' (`--wx/--wy`, `--nx/--ny`)
 */
export const mapPlaces = Object.entries(places).map(([slug, place]) => {
  const elevation = heightAt(field, place.lat, place.lng);
  const wide = views.w(place.lat, place.lng, elevation);
  const narrow = views.n(place.lat, place.lng, elevation);
  return {
    slug,
    name: place.name,
    lat: place.lat,
    lng: place.lng,
    elevation: Math.round(elevation),
    side: { w: labelSide(slug, wide.x), n: labelSide(slug, narrow.x) },
    vars: {
      "--wx": pct(wide.x),
      "--wy": pct(wide.y),
      "--nx": pct(narrow.x),
      "--ny": pct(narrow.y),
    },
  };
});
