// Fingerprint of everything the committed hero map posters depend on: the
// camera settings (MAP_VIEW), the terrain and heightmap, the resort and city
// locations the opening view is framed on, the map palette and
// how the renderer draws (src/map-style.js). scripts/capture-poster.js
// stores it in poster.json, and the build compares it with the current
// files, so stale posters can't ship. Build-time only: it reads files from
// the project root.

import { createHash } from "crypto";
import { readFileSync } from "fs";
import { resolve } from "path";
import { MAP_VIEW } from "../map-camera.js";

/**
 * @param {string} [root] - Project root
 * @returns {string} A short hex digest
 */
export function posterHash(root = process.cwd()) {
  const read = (path, encoding) => readFileSync(resolve(root, path), encoding);
  // The map palette and the sky it fades into, in all three theme blocks
  const palette = [
    ...read("src/styles/site.css", "utf8").matchAll(
      /--(?:map-[a-z]+|sky-\d|bg):\s*[^;]+;/g,
    ),
  ].map((m) => m[0].replace(/\s+/g, " "));
  return (
    createHash("sha256")
      .update(JSON.stringify(MAP_VIEW))
      .update(read("src/assets/terrain/terrain.json"))
      .update(read("src/assets/terrain/heightmap.webp"))
      // The opening view is framed on the resorts and cities
      .update(read("src/data/resort-locations.json"))
      .update(read("src/data/map-places.json"))
      .update(palette.join("\n"))
      .update(read("src/map-style.js", "utf8").replace(/\s+/g, " "))
      .digest("hex")
      .slice(0, 16)
  );
}
