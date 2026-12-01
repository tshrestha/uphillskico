/**
 * Poster capture: renders the hero map's opening view with the real WebGL
 * renderer, for both stage shapes and both themes, and saves the posters the
 * home page shows before the 3D view loads (and instead of it, without
 * WebGL2 or JavaScript). Because they come from the renderer itself, the
 * swap to the live view doesn't jump.
 *
 * Usage: node scripts/capture-poster.js
 *   e.g. npm run poster
 *
 * Re-run it after changing MAP_VIEW in src/map-camera.js, src/map-style.js,
 * the map palette (--map-* in src/styles/site.css) or the terrain: the build
 * fails while posters are stale (see src/data/poster-hash.js).
 *
 * It starts the Astro dev server, opens /?poster in headless Chrome with
 * software WebGL2, renders each shape at each of three widths with a
 * transparent sky, and writes src/assets/terrain/poster-<shape>-<theme>-
 * <width>.webp, plus poster.json with the fingerprint.
 */

import { dev } from "astro";
import { launch } from "chrome-launcher";
import sharp from "sharp";
import { format } from "prettier";
import { Buffer } from "buffer";
import { writeFileSync, readdirSync, unlinkSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { posterHash } from "../src/data/poster-hash.js";
import { MAP_VIEW } from "../src/map-camera.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "src/assets/terrain");

// Poster widths (px) for each stage shape. Both stages span the screen's
// width: a desktop or laptop for wide, a phone or portrait tablet for narrow.
export const POSTER_WIDTHS = {
  wide: [1440, 2160, 2880],
  narrow: [480, 860, 1290],
};
// The CSS width each shape's stage is typically shown at, so each poster
// width is drawn with the line thickness a screen of that density gets
const TYPICAL_CSS_WIDTH = { wide: 1440, narrow: 400 };
// Where each shape's stage typically sits in the hero (fractions of its
// height), for the part of the sky gradient the terrain's edges fade into
const TYPICAL_FRAME = { wide: [0.333, 1], narrow: [0.584, 1] };
const THEMES = ["light", "dark"];
const PORT = 4391;

const server = await dev({
  root,
  logLevel: "warn",
  server: { port: PORT, host: "127.0.0.1" },
});
const captures = [];
const chrome = await launch({
  chromeFlags: [
    "--headless=new",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--window-size=1440,900",
  ],
});

try {
  const targets = await (
    await fetch(`http://127.0.0.1:${chrome.port}/json/list`)
  ).json();
  const ws = new WebSocket(
    targets.find((t) => t.type === "page").webSocketDebuggerUrl,
  );
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const n = ++id;
      pending.set(n, resolve);
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const evaluate = async (expression) => {
    const { result } = await send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description);
    }
    return result.result.value;
  };

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/?poster` });
  let ready = false;
  for (let i = 0; i < 600 && !ready; i++) {
    await new Promise((r) => setTimeout(r, 100));
    ready = await evaluate("typeof window.__mapCapture === 'function'");
  }
  if (!ready) throw new Error("The 3D view didn't load (is WebGL2 available?)");

  // Capture everything first: the page imports the posters, so writing one
  // makes the dev server reload it mid-capture
  for (const theme of THEMES) {
    await evaluate(`(() => {
      document.documentElement.setAttribute("data-theme", "${theme}");
      document.dispatchEvent(new CustomEvent("themechange", { detail: "${theme}" }));
    })()`);
    for (const [shape, widths] of Object.entries(POSTER_WIDTHS)) {
      for (const width of widths) {
        const scale = width / TYPICAL_CSS_WIDTH[shape];
        const dataUrl = await evaluate(
          `window.__mapCapture("${shape}", ${width}, ${scale}, ${JSON.stringify(TYPICAL_FRAME[shape])})`,
        );
        captures.push({
          theme,
          shape,
          width,
          png: Buffer.from(dataUrl.split(",")[1], "base64"),
        });
      }
    }
  }
  ws.close();
} finally {
  await chrome.kill();
  await server.stop();
}

const files = [];
for (const { theme, shape, width, png } of captures) {
  const name = `poster-${shape}-${theme}-${width}.webp`;
  const info = await sharp(png)
    .webp({ quality: 58, alphaQuality: 70, effort: 6 })
    .toFile(join(outDir, name));
  files.push({ name, width, height: info.height, kb: info.size / 1024 });
}

// Remove posters from earlier widths or shapes that weren't written now
const written = new Set(files.map((f) => f.name));
for (const name of readdirSync(outDir)) {
  if (/^poster-.*\.webp$/.test(name) && !written.has(name)) {
    unlinkSync(join(outDir, name));
    console.log(`  removed stale ${name}`);
  }
}

const meta = {
  hash: posterHash(root),
  widths: POSTER_WIDTHS,
  aspect: Object.fromEntries(
    Object.entries(MAP_VIEW.shapes).map(([k, v]) => [k, v.aspect]),
  ),
};
// Written as Prettier would format it, so `npm run fmt` leaves it alone
writeFileSync(
  join(outDir, "poster.json"),
  await format(JSON.stringify(meta), { parser: "json" }),
);
for (const f of files) {
  console.log(
    `  ${f.name.padEnd(32)} ${f.width}×${f.height}  ${f.kb.toFixed(1)} KB`,
  );
}
console.log(`✓ ${files.length} posters, fingerprint ${meta.hash}`);
