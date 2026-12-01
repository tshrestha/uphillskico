// How the hero map's terrain looks: shaders, light, contour spacing, haze,
// the soft edge it fades out at, and the mesh built from the heightmap.
// Everything here decides the rendered pixels, so the committed posters
// depend on it: changing this file (or MAP_VIEW, the terrain or the --map-*
// palette) means re-running `npm run poster`, which the build enforces.
// Pure: no DOM.

/** Minor contour interval in metres; index lines every 5th */
export const CONTOUR_METRES = 200;

/** Direction towards the light: the south-west and above, so slopes facing
 * the viewer still read */
export const LIGHT = (() => {
  const v = [-0.5, 0.78, 0.38];
  const l = Math.hypot(...v);
  return v.map((n) => n / l);
})();

/**
 * The terrain has no hard edge: it fades out towards the crop's rounded
 * outline, over `fade` km, with a noisy wobble of up to `wobble` km so the
 * edge doesn't read as a rectangle. Everything at least fade + wobble inside
 * is fully drawn (the build checks every resort and city is).
 */
export const EDGE = { fade: 28, corner: 70, wobble: 10 };

/**
 * How far (km) a world point lies inside the terrain's rounded outline
 * @param {number} x - World x (km east of the centre)
 * @param {number} z - World z (km south of the centre)
 * @param {{halfX: number, halfZ: number}} world
 */
export function edgeInsideKm(x, z, { halfX, halfZ }) {
  const qx = Math.abs(x) - (halfX - EDGE.corner);
  const qz = Math.abs(z) - (halfZ - EDGE.corner);
  const outside =
    Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) +
    Math.min(Math.max(qx, qz), 0);
  return EDGE.corner - outside;
}

/** Distances (km from the camera) over which terrain fades into the haze */
export const hazeRange = (distance) => [distance * 0.85, distance * 1.7];

/** How much of the finer (half-interval) contours shows at a zoom level:
 * none at the whole-map view, all once well zoomed in */
export const detailFor = (zoom) => Math.min(1, Math.max(0, (zoom - 2) / 4));

export const VERTEX = `#version 300 es
layout(location = 0) in vec3 a_pos;
layout(location = 1) in vec3 a_normal;
uniform mat4 u_vp;
out vec3 v_pos;
out vec3 v_normal;
out float v_depth;
void main() {
  v_pos = a_pos;
  v_normal = a_normal;
  vec4 clip = u_vp * vec4(a_pos, 1.0);
  v_depth = clip.w;
  gl_Position = clip;
}`;

export const FRAGMENT = `#version 300 es
precision highp float;
in vec3 v_pos;
in vec3 v_normal;
in float v_depth;
uniform vec3 u_low;
uniform vec3 u_high;
uniform vec3 u_shade;
uniform vec3 u_hazeColor;
uniform vec2 u_hazeRange;
uniform vec4 u_contour;
uniform vec4 u_index;
uniform vec3 u_glowColor;
uniform vec3 u_glow; // pointer x, y in device px, and radius (0 = off)
uniform vec3 u_light;
uniform vec2 u_half; // the terrain's half width and depth, km
uniform vec3 u_edge; // edge fade, corner radius and wobble, km
uniform float u_toMetres; // world height to metres above the lowest point
uniform float u_min;
uniform float u_range;
uniform float u_interval;
uniform float u_detail; // 0 overview, 1 framed: fades in finer contours
uniform float u_lineScale; // device pixels per CSS pixel, so lines keep their width
out vec4 o;

// Anti-aliased contour lines, fading out where they crowd into moire
// (widths and crowding in CSS pixels, whatever the screen's density)
float contour(float metres, float interval, float width) {
  float f = metres / interval;
  float w = fwidth(f);
  float d = abs(fract(f - 0.5) - 0.5) / max(w, 1e-5);
  float hw = width * u_lineScale;
  float line = 1.0 - smoothstep(hw - 0.5, hw + 0.5, d);
  return line * (1.0 - smoothstep(0.18, 0.42, w * u_lineScale));
}

// Smooth value noise, for the wobble in the terrain's soft edge
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

// How far (km) a point lies inside the terrain's rounded outline
float insideEdge(vec2 p) {
  vec2 q = abs(p) - (u_half - u_edge.y);
  return u_edge.y - (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0));
}

void main() {
  float wobble = noise(v_pos.xz / 45.0) * 0.65 + noise(v_pos.xz / 13.0 + 7.3) * 0.35;
  float alpha = smoothstep(0.0, u_edge.x, insideEdge(v_pos.xz) - wobble * u_edge.z);
  if (alpha < 0.01) discard;

  float above = v_pos.y * u_toMetres;
  float t = clamp(above / u_range, 0.0, 1.0);
  float light = max(dot(normalize(v_normal), u_light), 0.0);
  vec3 base = mix(u_low, u_high, smoothstep(0.12, 0.95, t));
  vec3 col = mix(u_shade, base, 0.32 + 0.68 * light);

  // Whole-metre heights can sit exactly on a level across flat ground;
  // the half metre keeps those areas from filling with line colour
  float metres = above + u_min + 0.5;
  float minor = contour(metres, u_interval, 0.55) * u_contour.a;
  float fine = contour(metres, u_interval * 0.5, 0.5) * u_contour.a * 0.8 * u_detail;
  float major = contour(metres, u_interval * 5.0, 0.95) * u_index.a;
  float a = max(max(minor, fine), major);
  vec3 lineCol = major >= max(minor, fine) ? u_index.rgb : u_contour.rgb;

  // After dark, contours near the pointer catch the headlamp
  if (u_glow.z > 0.0) {
    float g = 1.0 - smoothstep(0.0, u_glow.z, distance(gl_FragCoord.xy, u_glow.xy));
    lineCol = mix(lineCol, u_glowColor, g);
    a = min(1.0, a * (1.0 + 2.0 * g));
  }
  col = mix(col, lineCol, a);
  col = mix(col, u_hazeColor, smoothstep(u_hazeRange.x, u_hazeRange.y, v_depth) * 0.55);
  // Premultiplied, as the canvas composites it over the sky
  o = vec4(col * alpha, alpha);
}`;

/** Terrain grid (every `step`th heightmap sample) with smooth normals */
export function buildMesh(heights, terrain, world, step) {
  const { width: W, height: H, crop } = terrain;
  const cols = Math.floor((W - 1) / step) + 1;
  const rows = Math.floor((H - 1) / step) + 1;
  const lngAt = (c) => crop.west + ((c + 0.5) / W) * (crop.east - crop.west);
  const latAt = (r) => crop.north - ((r + 0.5) / H) * (crop.north - crop.south);

  const positions = new Float32Array(cols * rows * 3);
  const normals = new Float32Array(cols * rows * 3);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const sr = Math.min(H - 1, r * step);
      const sc = Math.min(W - 1, c * step);
      const p = world.toWorld(latAt(sr), lngAt(sc), heights[sr * W + sc]);
      positions.set(p, (r * cols + c) * 3);
    }
  }
  const y = (r, c) =>
    positions[
      (Math.max(0, Math.min(rows - 1, r)) * cols +
        Math.max(0, Math.min(cols - 1, c))) *
        3 +
        1
    ];
  const dx = positions[3] - positions[0];
  const dz = positions[cols * 3 + 2] - positions[2];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const gx = (y(r, c + 1) - y(r, c - 1)) / (2 * dx);
      const gz = (y(r + 1, c) - y(r - 1, c)) / (2 * dz);
      const l = Math.hypot(gx, 1, gz);
      normals.set([-gx / l, 1 / l, -gz / l], (r * cols + c) * 3);
    }
  }

  const indices = new Uint32Array((cols - 1) * (rows - 1) * 6);
  let k = 0;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const i = r * cols + c;
      indices.set([i, i + cols, i + 1, i + 1, i + cols, i + cols + 1], k);
      k += 6;
    }
  }
  return { positions, normals, indices };
}
