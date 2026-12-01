// How the hero map's terrain looks: shaders, light, contour spacing and how
// it fades into the sky. The terrain mesh is built on the GPU from the
// heightmap texture, so the page does no geometry work. Everything here
// decides the rendered pixels, so the committed posters depend on it:
// changing this file (or MAP_VIEW, the terrain or the --map-*/--sky-*
// palette) means re-running `npm run poster`, which the build enforces.
// Pure: no DOM.

/** Minor contour interval in metres; index lines every 5th */
export const CONTOUR_METRES = 200;

/** Direction towards the light: low in the south-west, so slopes cast
 * strong shading and the relief reads */
export const LIGHT = (() => {
  const v = [-0.62, 0.52, 0.58];
  const l = Math.hypot(...v);
  return v.map((n) => n / l);
})();

/**
 * The terrain has no hard edge: towards the crop's rounded outline it takes
 * on the colour of the sky behind it and fades out, over `fade` km, with a
 * slow wobble of up to `wobble` km so the edge doesn't read as a rectangle.
 * Everything at least fade + wobble inside is fully drawn (the build checks
 * every resort and city is).
 */
export const EDGE = { fade: 34, corner: 80, wobble: 6 };

/**
 * The hero's sky gradient stops (fractions of the hero's height), matching
 * .hero's background in home.css. The terrain fades into these colours.
 */
export const SKY_STOPS = [0, 0.38, 0.68, 0.86, 1];

/**
 * Where (as a fraction of the hero's height) the terrain starts turning into
 * the page's colour, so the hero runs into the page with no seam. This is
 * done in colour rather than transparency, so nothing behind the map (the
 * horizon glow) can show through at the foot.
 */
export const FOOT_FADE = 0.9;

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

// The terrain grid, built from the vertex index: two triangles per cell
// between heightmap samples, each vertex raised to the smoothed height there
// (the cubic B-spline's value at a sample, a [1 4 1]/6 filter each way)
export const VERTEX = `#version 300 es
precision highp float;
precision highp int;
uniform mat4 u_vp;
uniform highp sampler2D u_heights;
uniform ivec2 u_size;
uniform vec2 u_half;
uniform float u_exaggeration;
out vec3 v_pos;
out float v_depth;
const ivec2 corners[6] = ivec2[6](
  ivec2(0, 0), ivec2(0, 1), ivec2(1, 0),
  ivec2(1, 0), ivec2(0, 1), ivec2(1, 1)
);
void main() {
  int cols = u_size.x - 1;
  int cell = gl_VertexID / 6;
  ivec2 p = ivec2(cell % cols, cell / cols) + corners[gl_VertexID % 6];
  float h = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      float w = (i == 0 ? 4.0 : 1.0) * (j == 0 ? 4.0 : 1.0) / 36.0;
      h += w * texelFetch(u_heights, clamp(p + ivec2(i, j), ivec2(0), u_size - 1), 0).r;
    }
  }
  vec2 xz = (vec2(p) + 0.5) / vec2(u_size) * 2.0 * u_half - u_half;
  v_pos = vec3(xz.x, h / 1000.0 * u_exaggeration, xz.y);
  vec4 clip = u_vp * vec4(v_pos, 1.0);
  v_depth = clip.w;
  gl_Position = clip;
}`;

/** Vertices to draw for a heightmap's grid (two triangles per cell) */
export const gridVertexCount = ({ width, height }) =>
  (width - 1) * (height - 1) * 6;

export const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
in vec3 v_pos;
in float v_depth;
uniform highp sampler2D u_heights; // metres above the lowest point, R32F
uniform ivec2 u_size; // heightmap size, pixels
uniform vec2 u_texelKm; // one heightmap pixel, km (east, south)
uniform vec3 u_low;
uniform vec3 u_high;
uniform vec3 u_shade;
uniform vec3 u_sky[5]; // the hero's sky gradient, top to bottom
uniform float u_skyStop[5];
uniform vec2 u_frame; // the canvas's top and bottom, as fractions of the hero
uniform float u_canvasHeight; // device pixels
uniform float u_foot; // hero fraction where the terrain starts fading into the page
uniform vec2 u_hazeRange;
uniform vec4 u_contour;
uniform vec4 u_index;
uniform vec3 u_glowColor;
uniform vec3 u_glow; // pointer x, y in device px, and radius (0 = off)
uniform vec3 u_light;
uniform vec2 u_half; // the terrain's half width and depth, km
uniform vec3 u_edge; // edge fade, corner radius and wobble, km
uniform float u_exaggeration;
uniform float u_min;
uniform float u_range;
uniform float u_interval;
uniform float u_detail; // 0 overview, 1 framed: fades in finer contours
uniform float u_lineScale; // device pixels per CSS pixel, so lines keep their width
out vec4 o;

// Cubic B-spline weights (and their slopes) for the 4 samples around t
vec4 splineWeights(float t) {
  float t2 = t * t;
  float t3 = t2 * t;
  float u = 1.0 - t;
  return vec4(u * u * u, 3.0 * t3 - 6.0 * t2 + 4.0, -3.0 * t3 + 3.0 * t2 + 3.0 * t + 1.0, t3) / 6.0;
}
vec4 splineSlopes(float t) {
  float t2 = t * t;
  float u = 1.0 - t;
  return vec4(-3.0 * u * u, 9.0 * t2 - 12.0 * t, -9.0 * t2 + 6.0 * t + 3.0, 3.0 * t2) / 6.0;
}

// Smooth height (metres above the lowest point) and its slope per heightmap
// pixel, so contours are smooth curves rather than following mesh triangles
vec3 terrainAt(vec2 xz) {
  vec2 texel = (xz + u_half) / (2.0 * u_half) * vec2(u_size) - 0.5;
  vec2 base = floor(texel);
  vec2 f = texel - base;
  vec4 wx = splineWeights(f.x);
  vec4 wy = splineWeights(f.y);
  vec4 dx = splineSlopes(f.x);
  vec4 dy = splineSlopes(f.y);
  vec3 sum = vec3(0.0);
  for (int j = 0; j < 4; j++) {
    for (int i = 0; i < 4; i++) {
      ivec2 p = clamp(ivec2(base) + ivec2(i - 1, j - 1), ivec2(0), u_size - 1);
      float h = texelFetch(u_heights, p, 0).r;
      sum += h * vec3(wx[i] * wy[j], dx[i] * wy[j], wx[i] * dy[j]);
    }
  }
  return sum;
}

// Anti-aliased contour lines, fading out where they crowd into moire
// (widths and crowding in CSS pixels, whatever the screen's density)
float contour(float metres, float interval, float width) {
  float f = metres / interval;
  float w = fwidth(f);
  float d = abs(fract(f - 0.5) - 0.5) / max(w, 1e-5);
  float hw = width * u_lineScale;
  float line = 1.0 - smoothstep(hw - 0.5, hw + 0.5, d);
  return line * (1.0 - smoothstep(0.12, 0.3, w * u_lineScale));
}

// Smooth value noise, for the slow wobble in the terrain's soft edge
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

// How far down the hero this pixel is (0 top, 1 bottom)
float heroY() {
  return mix(u_frame.x, u_frame.y, 1.0 - gl_FragCoord.y / u_canvasHeight);
}

// The sky behind this pixel: the hero's gradient at its height
vec3 skyBehind(float t) {
  vec3 c = u_sky[0];
  for (int i = 1; i < 5; i++) {
    c = mix(c, u_sky[i], clamp((t - u_skyStop[i - 1]) / (u_skyStop[i] - u_skyStop[i - 1]), 0.0, 1.0));
  }
  return c;
}

void main() {
  float inside = insideEdge(v_pos.xz) - noise(v_pos.xz / 60.0) * u_edge.z;
  float edge = smoothstep(0.0, u_edge.x, inside);
  if (edge < 0.004) discard;

  vec3 terrain = terrainAt(v_pos.xz);
  float above = terrain.x;
  // Lighting from the smooth surface: slope in world units, exaggerated
  vec2 slope = terrain.yz / u_texelKm * u_exaggeration / 1000.0;
  vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
  float light = max(dot(normal, u_light), 0.0);

  float t = clamp(above / u_range, 0.0, 1.0);
  // Valleys in the low colour, high ground whitening into snow
  vec3 base = mix(u_low, u_high, smoothstep(0.1, 0.78, t));
  vec3 col = mix(u_shade, base, min(1.0, 0.24 + 0.9 * light));

  // Whole-metre heights can sit exactly on a level across flat ground;
  // the half metre keeps those areas from filling with line colour
  float metres = above + u_min + 0.5;
  float minor = contour(metres, u_interval, 0.4) * u_contour.a;
  float fine = contour(metres, u_interval * 0.5, 0.35) * u_contour.a * 0.7 * u_detail;
  float major = contour(metres, u_interval * 5.0, 0.7) * u_index.a;
  float a = max(max(minor, fine), major);
  vec3 lineCol = major >= max(minor, fine) ? u_index.rgb : u_contour.rgb;

  // After dark, contours near the pointer catch the headlamp
  if (u_glow.z > 0.0) {
    float g = 1.0 - smoothstep(0.0, u_glow.z, distance(gl_FragCoord.xy, u_glow.xy));
    lineCol = mix(lineCol, u_glowColor, g);
    a = min(1.0, a * (1.0 + 2.5 * g));
  }
  col = mix(col, lineCol, a);

  // Into the sky: distance haze, then towards the edge the terrain takes on
  // the sky's colour before it turns transparent, so no seam shows
  float heroT = heroY();
  vec3 sky = skyBehind(heroT);
  col = mix(col, sky, smoothstep(u_hazeRange.x, u_hazeRange.y, v_depth) * 0.6);
  col = mix(sky, col, smoothstep(0.15, 1.0, edge));
  float alpha = smoothstep(0.0, 0.45, edge);
  // At the hero's foot the terrain turns into the page's colour
  float foot = smoothstep(u_foot, 1.0, heroT);
  col = mix(col, u_sky[4], foot);
  alpha = mix(alpha, 1.0, foot);
  // Premultiplied, as the canvas composites it over the sky
  o = vec4(col * alpha, alpha);
}`;
