// Camera and projection for the hero map, shared by the build (prerendered
// marker positions, poster framing) and the browser (the WebGL view and live
// markers), so all three line up exactly. Pure math: no DOM, no imports.
//
// World units are kilometres: x runs east, y up, z south. The camera sits
// east of its target looking west, so screen right is north.

const DEG = Math.PI / 180;

/** Tunable view settings. Changing any of them means re-capturing posters. */
export const MAP_VIEW = {
  // North–south stretch, so the resorts spread across the screen (north is
  // to the right); like the vertical exaggeration, a deliberate distortion
  stretchNS: 1.6,
  shapes: {
    // Desktop and tablet landscape
    wide: {
      aspect: 2.4,
      // Vertical exaggeration, so 3 km of relief reads across a 400 km map
      exaggeration: 12,
      fov: 26,
      pitch: 25,
      framedPitch: 40,
      // Width of terrain framed around a selected resort, and how far below
      // the stage centre it sits (NDC), leaving room for the flag above it
      framedWidthKm: 60,
      framedShift: -0.3,
      // Where the overview's terrain must fit, in normalised device coords.
      // The band above `top` is sky that the hero title may overlap.
      // Where the resorts and cities must fit in the opening view (NDC).
      // The top leaves room for the tallest pole under the title band; the
      // terrain itself runs off the sides and the bottom.
      content: { left: -0.92, right: 0.92, top: 0.2, bottom: -0.8 },
      // How far down the stage the hero title may reach (fraction of height).
      // Pin heads must stay below it.
      titleBand: 0.25,
    },
    // Phones and portrait screens
    narrow: {
      aspect: 1.0,
      // A phone's map is small, so its mountains stand taller
      exaggeration: 18,
      fov: 30,
      pitch: 46,
      framedPitch: 50,
      framedWidthKm: 46,
      framedShift: -0.2,
      // The bottom keeps the lower-left corner clear for the compass
      content: { left: -0.88, right: 0.88, top: 0.4, bottom: -0.6 },
      titleBand: 0.15,
    },
  },
  // Pin pole height as a fraction of the stage height (worst to best rank)
  pole: { min: 0.035, max: 0.15 },
};

/**
 * 0 for the worst rank (or no rank), 1 for the best, as the old range did
 * @param {number|undefined} rank
 * @param {number} count - Number of resorts
 */
export function rankStrength(rank, count) {
  if (!rank || count <= 1) return rank ? 1 : 0;
  return Math.max(0, Math.min(1, (count - rank) / (count - 1)));
}

/** Pole height as a fraction of stage height for a resort's rank */
export function poleFraction(rank, count) {
  const { min, max } = MAP_VIEW.pole;
  return min + rankStrength(rank, count) * (max - min);
}

/**
 * World coordinates for the terrain described by terrain.json, with the
 * stage shape's vertical exaggeration
 * @param {object} terrain - src/assets/terrain/terrain.json
 * @param {"wide"|"narrow"} [shapeName]
 */
export function createWorld(terrain, shapeName = "wide") {
  const { crop, kmPerDegLon, minElevation, maxElevation } = terrain;
  // World km per degree of latitude, stretched north–south
  const kmPerDegLat = terrain.kmPerDegLat * MAP_VIEW.stretchNS;
  const lng0 = (crop.west + crop.east) / 2;
  const lat0 = (crop.south + crop.north) / 2;
  const { exaggeration } = MAP_VIEW.shapes[shapeName];
  const k = exaggeration / 1000;
  return {
    terrain,
    exaggeration,
    halfX: ((crop.east - crop.west) / 2) * kmPerDegLon,
    halfZ: ((crop.north - crop.south) / 2) * kmPerDegLat,
    top: (maxElevation - minElevation) * k,
    bottom: 0,
    /** Elevation in metres to world height */
    height: (metres) => (metres - minElevation) * k,
    /** Latitude, longitude and elevation (m) to a world point */
    toWorld: (lat, lng, metres) => [
      (lng - lng0) * kmPerDegLon,
      (metres - minElevation) * k,
      (lat0 - lat) * kmPerDegLat,
    ],
  };
}

/* ---------- 4×4 matrices, column-major as WebGL expects ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalize = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

function multiply(a, b) {
  const out = new Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[r] * b[c * 4] +
        a[4 + r] * b[c * 4 + 1] +
        a[8 + r] * b[c * 4 + 2] +
        a[12 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

/** The camera's position in the world */
export function eyeOf(cam) {
  const p = cam.pitch * DEG;
  const h = cam.heading * DEG;
  return [
    cam.target[0] + cam.distance * Math.cos(p) * Math.cos(h),
    cam.target[1] + cam.distance * Math.sin(p),
    cam.target[2] + cam.distance * Math.cos(p) * Math.sin(h),
  ];
}

/**
 * Combined view-projection matrix, with the camera's lens shift applied in
 * normalised device coordinates
 * @returns {number[]} 16 numbers, column-major
 */
export function viewProjection(cam) {
  const eye = eyeOf(cam);
  const f = normalize(sub(cam.target, eye));
  const s = normalize(cross(f, [0, 1, 0]));
  const u = cross(s, f);
  const view = [
    s[0],
    u[0],
    -f[0],
    0,
    s[1],
    u[1],
    -f[1],
    0,
    s[2],
    u[2],
    -f[2],
    0,
    -dot(s, eye),
    -dot(u, eye),
    dot(f, eye),
    1,
  ];
  const near = cam.distance / 20;
  const far = cam.distance * 6;
  const t = 1 / Math.tan((cam.fov * DEG) / 2);
  const proj = [
    t / cam.aspect,
    0,
    0,
    0,
    0,
    t,
    0,
    0,
    0,
    0,
    (far + near) / (near - far),
    -1,
    0,
    0,
    (2 * far * near) / (near - far),
    0,
  ];
  const shift = [
    1,
    0,
    0,
    0,
    0,
    1,
    0,
    0,
    0,
    0,
    1,
    0,
    cam.shiftX,
    cam.shiftY,
    0,
    1,
  ];
  return multiply(shift, multiply(proj, view));
}

/**
 * Project a world point through a view-projection matrix
 * @returns {{x: number, y: number, depth: number}} x and y as fractions of
 *   the stage (0,0 top left), depth as clip w (distance in front)
 */
export function project(matrix, [x, y, z]) {
  const m = matrix;
  const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
  const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
  const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
  return { x: (cx / cw + 1) / 2, y: (1 - cy / cw) / 2, depth: cw };
}

/**
 * The whole-map camera for a stage shape: as close as possible while every
 * resort and city fits the shape's content box. The terrain around them
 * runs off the stage's sides and bottom, and fades into the sky only at its
 * far edge.
 * @param {ReturnType<typeof createWorld>} world
 * @param {"wide"|"narrow"} shapeName
 * @param {number[][]} points - World points of the resorts and cities
 */
export function overviewCamera(world, shapeName, points) {
  const shape = MAP_VIEW.shapes[shapeName];
  const box = shape.content;
  const base = {
    target: [0, world.top * 0.25, 0],
    pitch: shape.pitch,
    heading: 0,
    fov: shape.fov,
    aspect: shape.aspect,
    shiftX: 0,
    shiftY: 0,
  };
  const pts = points;
  const bounds = (distance) => {
    const m = viewProjection({ ...base, distance });
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      const { x, y } = project(m, p);
      const nx = x * 2 - 1;
      const ny = 1 - y * 2;
      minX = Math.min(minX, nx);
      maxX = Math.max(maxX, nx);
      minY = Math.min(minY, ny);
      maxY = Math.max(maxY, ny);
    }
    return { minX, maxX, minY, maxY };
  };
  const fits = (b) =>
    b.maxX - b.minX <= box.right - box.left &&
    b.maxY - b.minY <= box.top - box.bottom;

  // Projected size shrinks as the camera backs away: find the closest fit
  let lo = 10;
  let hi = 20000;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (fits(bounds(mid))) hi = mid;
    else lo = mid;
  }
  const b = bounds(hi);
  return {
    ...base,
    distance: hi,
    shiftX: (box.left + box.right) / 2 - (b.minX + b.maxX) / 2,
    shiftY: box.bottom - b.minY,
  };
}

/**
 * A camera framing the shape's `framedWidthKm` of terrain around a world point, which
 * sits a little below the stage centre to leave room for the flag above it
 */
export function framedCamera(world, shapeName, point) {
  const shape = MAP_VIEW.shapes[shapeName];
  const halfFov = (shape.fov * DEG) / 2;
  return {
    target: point,
    pitch: shape.framedPitch,
    heading: 0,
    fov: shape.fov,
    aspect: shape.aspect,
    distance: shape.framedWidthKm / (2 * Math.tan(halfFov) * shape.aspect),
    shiftX: 0,
    shiftY: shape.framedShift,
  };
}

/** Ease in and out, for camera glides */
export const easeInOut = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

/**
 * A camera part way between two others: the target moves in a straight
 * line and the distance moves in log space, which reads as a steady zoom
 */
export function lerpCamera(a, b, t) {
  const mix = (p, q) => p + (q - p) * t;
  return {
    target: [0, 1, 2].map((i) => mix(a.target[i], b.target[i])),
    distance: Math.exp(mix(Math.log(a.distance), Math.log(b.distance))),
    pitch: mix(a.pitch, b.pitch),
    heading: mix(a.heading, b.heading),
    fov: mix(a.fov, b.fov),
    aspect: b.aspect,
    shiftX: mix(a.shiftX, b.shiftX),
    shiftY: mix(a.shiftY, b.shiftY),
  };
}

/** How much closer a camera is than the overview, for scaling pin poles */
export const zoomOf = (cam, overview) => overview.distance / cam.distance;

/**
 * Terrain elevation (m) at a latitude and longitude, on the same smooth
 * (cubic B-spline) surface the renderer draws
 * @param {{heights: ArrayLike<number>, width: number, height: number,
 *   crop: {west: number, east: number, south: number, north: number}}} field
 */
export function heightAt(field, lat, lng) {
  const { heights, width, height, crop } = field;
  const fx = ((lng - crop.west) / (crop.east - crop.west)) * width - 0.5;
  const fy = ((crop.north - lat) / (crop.north - crop.south)) * height - 0.5;
  const at = (x, y) =>
    heights[
      Math.min(height - 1, Math.max(0, y)) * width +
        Math.min(width - 1, Math.max(0, x))
    ];
  const weights = (t) => {
    const u = 1 - t;
    return [
      u * u * u,
      3 * t ** 3 - 6 * t * t + 4,
      -3 * t ** 3 + 3 * t * t + 3 * t + 1,
      t ** 3,
    ].map((w) => w / 6);
  };
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const wx = weights(fx - x0);
  const wy = weights(fy - y0);
  let sum = 0;
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 4; i++) {
      sum += wx[i] * wy[j] * at(x0 + i - 1, y0 + j - 1);
    }
  }
  return sum;
}

/**
 * Which side of its dot a city's label goes, given the dot's position
 * across the stage (0–1): the left near the right edge, the right near the
 * left edge, and otherwise the city's own side. Colorado Springs sits just
 * south of Denver, so its label goes on the left, clear of Denver's.
 */
export function labelSide(slug, x) {
  if (x > 0.62) return "left";
  if (x < 0.38) return "right";
  return slug === "colorado-springs" ? "left" : "right";
}

/** Media query for the narrow stage shape; keep in step with home.css */
export const STAGE_NARROW_QUERY = "(max-aspect-ratio: 1/1)";
