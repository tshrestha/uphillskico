// The hero map's 3D terrain: plain WebGL2, loaded on demand once the page
// has loaded. Draws Colorado's mountains from the committed heightmap as a
// cut relief model with contour lines, glides the camera between the whole
// map and selected resorts, and tells the map controller where each pin
// stands. Draws only when something changes, never in an idle loop.

import {
  MAP_VIEW,
  STAGE_NARROW_QUERY,
  createWorld,
  overviewCamera,
  framedCamera,
  viewProjection,
  project,
  lerpCamera,
  easeInOut,
  zoomOf,
  labelSide,
} from "./map-camera.js";
import {
  CONTOUR_METRES,
  LIGHT,
  EDGE,
  SKY_STOPS,
  FOOT_FADE,
  VERTEX,
  FRAGMENT,
  hazeRange,
  detailFor,
  gridVertexCount,
} from "./map-style.js";
import terrain from "./assets/terrain/terrain.json";
import heightmapUrl from "./assets/terrain/heightmap.webp?url";

const reduceMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

const GLIDE_MS = 900;
const MAX_PIXELS = 3_600_000; // cap on canvas pixels (width × height × dpr²)
const GLOW_RADIUS = 170; // CSS px around the pointer where contours glow

/** True when this browser can draw the 3D view */
export function supportsWebGL2() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

// Decode the heightmap: whole metres, high byte red and low byte green
async function loadHeights(url, width, height) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Heightmap ${res.status}`);
  const bitmap = await createImageBitmap(await res.blob(), {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0);
  const px = ctx.getImageData(0, 0, width, height).data;
  const heights = new Float32Array(width * height);
  for (let i = 0; i < heights.length; i++) {
    heights[i] = px[i * 4] * 256 + px[i * 4 + 1];
  }
  return heights;
}

function compile(gl) {
  const shader = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s));
    }
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program));
  }
  const uniforms = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const { name } = gl.getActiveUniform(program, i);
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

// Any CSS colour to [r, g, b, a] in 0–1, via a canvas
const probe = document.createElement("canvas").getContext("2d");
function parseColor(value, fallback) {
  probe.fillStyle = fallback;
  probe.fillStyle = value.trim() || fallback;
  const c = probe.fillStyle;
  if (c.startsWith("#")) {
    const n = parseInt(c.slice(1), 16);
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
  }
  const [r, g, b, a = 1] = c.match(/[\d.]+/g).map(Number);
  return [r / 255, g / 255, b / 255, a];
}

/**
 * Create the 3D terrain view in the hero's map stage
 * @param {object} options
 * @param {ReturnType<import("./hero.js").initHero>} options.controller
 * @param {() => void} options.onLost - Called if the WebGL context is lost
 * @returns {Promise<{frame: Function, destroy: Function, canvas: HTMLCanvasElement}|null>}
 */
export async function createTerrainView({ controller, onLost }) {
  const { stage, map, pins } = controller;
  // City labels, positioned like pins but not interactive
  const places = [...map.querySelectorAll(".place")].map((el) => ({
    el,
    slug: el.dataset.slug,
    lat: Number(el.dataset.lat),
    lng: Number(el.dataset.lng),
    elevation: Number(el.dataset.elev),
  }));
  const canvas = document.createElement("canvas");
  canvas.className = "map-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    alpha: true,
    premultipliedAlpha: true,
  });
  if (!gl) return null;

  const narrow = window.matchMedia(STAGE_NARROW_QUERY);
  const shapeName = () => (narrow.matches ? "narrow" : "wide");
  // Each stage shape exaggerates heights differently
  let world = createWorld(terrain, shapeName());
  const heights = await loadHeights(
    heightmapUrl,
    terrain.width,
    terrain.height,
  );
  // Let the browser breathe between decoding the heightmap and setting up
  // WebGL, so neither shows up as one long task
  await new Promise((resolve) => setTimeout(resolve));
  const { program, uniforms: u } = compile(gl);

  // Heights as a float texture: the shader samples it smoothly per pixel
  // for contours and lighting (texelFetch, so no float filtering is needed)
  const above = new Float32Array(heights.length);
  for (let i = 0; i < heights.length; i++) {
    above[i] = heights[i] - terrain.minElevation;
  }
  const heightTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, heightTexture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R32F,
    terrain.width,
    terrain.height,
    0,
    gl.RED,
    gl.FLOAT,
    above,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  // No vertex buffers: the vertex shader builds the grid from the heights
  const vao = gl.createVertexArray();
  const vertexCount = gridVertexCount(terrain);
  gl.enable(gl.DEPTH_TEST);

  /* ---- Colours, from CSS so both themes follow the site's tokens ---- */
  let colors = {};
  function readColors() {
    const css = getComputedStyle(document.documentElement);
    const get = (name, fallback) =>
      parseColor(css.getPropertyValue(name), fallback);
    colors = {
      low: get("--map-low", "#b8c8f5"),
      high: get("--map-high", "#ffffff"),
      shade: get("--map-shade", "#3049c4"),
      sky: ["--sky-1", "--sky-2", "--sky-3", "--sky-4", "--bg"].map((name) =>
        get(name, "#5f8cff").slice(0, 3),
      ),
      contour: get("--map-contour", "rgba(16, 40, 170, 0.28)"),
      index: get("--map-index", "rgba(16, 40, 170, 0.55)"),
      glow: get("--map-glow", "#ffc22e"),
    };
  }
  readColors();

  /* ---- Camera ---- */
  // The opening view frames every resort and city
  const pointsIn = (w) =>
    [...pins, ...places].map((p) => w.toWorld(p.lat, p.lng, p.elevation));
  let overview = overviewCamera(world, shapeName(), pointsIn(world));
  let cam = overview;
  let framed = null;
  let glide = null;
  let glow = null; // pointer position in CSS px, when the headlamp is on

  const pointOf = (pin) => world.toWorld(pin.lat, pin.lng, pin.elevation);
  const destination = () =>
    framed ? framedCamera(world, shapeName(), pointOf(framed)) : overview;

  /* ---- Sizing ---- */
  let size = { w: 0, h: 0, dpr: 1 };
  // Where the canvas sits in the hero (fractions of its height), so the
  // terrain can fade into the exact part of the sky gradient behind it
  let frameInHero = [0.36, 1];
  function resize() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w * h * dpr * dpr > MAX_PIXELS) dpr = Math.sqrt(MAX_PIXELS / (w * h));
    size = { w, h, dpr };
    const heroRect = hero.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    frameInHero = [
      (stageRect.top - heroRect.top) / heroRect.height,
      (stageRect.bottom - heroRect.top) / heroRect.height,
    ];
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
  }

  /* ---- Drawing, on demand ---- */
  let pending = null;
  let inView = true;
  let dirty = false;
  const requestRender = () => {
    if (!inView || document.hidden) {
      dirty = true;
      return;
    }
    if (!pending) pending = requestAnimationFrame(render);
  };

  function render(now = performance.now()) {
    pending = null;
    dirty = false;
    let moving = false;

    if (glide) {
      const t = Math.min(1, (now - glide.start) / GLIDE_MS);
      cam = lerpCamera(glide.from, glide.to, easeInOut(t));
      if (t >= 1) {
        cam = glide.to;
        glide = null;
      } else moving = true;
    }
    map.classList.toggle("is-moving", !!glide);

    const vp = viewProjection(cam);
    const zoom = zoomOf(cam, overview);
    draw(
      vp,
      cam,
      zoom,
      size.dpr,
      frameInHero,
      glow && { ...glow, height: size.h },
    );
    placePins(vp, zoom);
    placePlaces(vp);
    if (moving) requestRender();
  }

  // One frame of terrain into the canvas at its current size
  function draw(vp, camera, zoom, lineScale, frame, glowAt) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(program);
    gl.uniformMatrix4fv(u.u_vp, false, vp);
    gl.uniform3fv(u.u_low, colors.low.slice(0, 3));
    gl.uniform3fv(u.u_high, colors.high.slice(0, 3));
    gl.uniform3fv(u.u_shade, colors.shade.slice(0, 3));
    gl.uniform3fv(u["u_sky[0]"], colors.sky.flat());
    gl.uniform1fv(u["u_skyStop[0]"], SKY_STOPS);
    gl.uniform2fv(u.u_frame, frame);
    gl.uniform1f(u.u_canvasHeight, canvas.height);
    gl.uniform1f(u.u_foot, FOOT_FADE);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, heightTexture);
    gl.uniform1i(u.u_heights, 0);
    gl.uniform2i(u.u_size, terrain.width, terrain.height);
    gl.uniform2f(
      u.u_texelKm,
      (2 * world.halfX) / terrain.width,
      (2 * world.halfZ) / terrain.height,
    );
    gl.uniform2fv(u.u_hazeRange, hazeRange(camera.distance));
    gl.uniform4fv(u.u_contour, colors.contour);
    gl.uniform4fv(u.u_index, colors.index);
    gl.uniform3fv(u.u_glowColor, colors.glow.slice(0, 3));
    gl.uniform3f(
      u.u_glow,
      glowAt ? glowAt.x * lineScale : 0,
      glowAt ? (glowAt.height - glowAt.y) * lineScale : 0,
      glowAt ? GLOW_RADIUS * lineScale : 0,
    );
    gl.uniform1f(u.u_lineScale, lineScale);
    gl.uniform2f(u.u_half, world.halfX, world.halfZ);
    gl.uniform3f(u.u_edge, EDGE.fade, EDGE.corner, EDGE.wobble);
    gl.uniform3fv(u.u_light, LIGHT);
    gl.uniform1f(u.u_exaggeration, world.exaggeration);
    gl.uniform1f(u.u_min, terrain.minElevation);
    gl.uniform1f(u.u_range, terrain.maxElevation - terrain.minElevation);
    gl.uniform1f(u.u_interval, CONTOUR_METRES);
    gl.uniform1f(u.u_detail, detailFor(zoom));
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, vertexCount);
    gl.bindVertexArray(null);
  }

  // Move the city labels to where their towns are drawn
  function placePlaces(vp) {
    const band = MAP_VIEW.shapes[shapeName()].titleBand;
    for (const place of places) {
      const p = project(
        vp,
        world.toWorld(place.lat, place.lng, place.elevation),
      );
      place.el.style.setProperty("--x", (p.x * 100).toFixed(3));
      // Both attributes: only the current shape's one applies
      const side = labelSide(place.slug, p.x);
      place.el.dataset.sideW = side;
      place.el.dataset.sideN = side;
      place.el.style.setProperty("--y", (p.y * 100).toFixed(3));
      place.el.classList.toggle(
        "is-out",
        p.depth <= 0 || p.x < 0.03 || p.x > 0.97 || p.y < band || p.y > 0.95,
      );
    }
  }

  // Tell the controller where each pin stands, nearer pins on top
  function placePins(vp, zoom) {
    const scale = Math.min(1.6, Math.max(1, 1 + 0.25 * Math.log2(zoom)));
    // Pins whose head would reach into the title band are out of view too
    const band = MAP_VIEW.shapes[shapeName()].titleBand;
    const placed = pins.map((pin) => {
      const p = project(vp, pointOf(pin));
      const pole = pin.pole * scale;
      return {
        slug: pin.slug,
        x: p.x,
        y: p.y,
        depth: p.depth,
        pole,
        out:
          p.depth <= 0 ||
          p.x < 0.03 ||
          p.x > 0.97 ||
          p.y > 1.04 ||
          p.y - pole < band,
      };
    });
    const order = [...placed].sort((a, b) => b.depth - a.depth);
    order.forEach((p, i) => (p.z = i + 1));
    controller.place(new Map(placed.map((p) => [p.slug, p])));
  }

  /* ---- Events ---- */
  const isNight = () =>
    document.documentElement.getAttribute("data-theme") === "dark";
  const observer = new ResizeObserver(() => {
    resize();
    requestRender();
  });
  const onShape = () => {
    world = createWorld(terrain, shapeName());
    overview = overviewCamera(world, shapeName(), pointsIn(world));
    glide = null;
    cam = destination();
    requestRender();
  };
  const onTheme = () => {
    readColors();
    // The headlamp glow belongs to the night theme only
    if (!isNight()) glow = null;
    requestRender();
  };
  const onVisibility = () => {
    if (!document.hidden && dirty) requestRender();
  };
  const scheme = window.matchMedia("(prefers-color-scheme: dark)");
  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView && dirty) requestRender();
  });

  const onPointerMove = (e) => {
    const rect = stage.getBoundingClientRect();
    // Only the headlamp follows the pointer; hovering never moves the camera
    glow = isNight()
      ? { x: e.clientX - rect.left, y: e.clientY - rect.top }
      : null;
    requestRender();
  };
  const onPointerLeave = () => {
    glow = null;
    requestRender();
  };
  const hero = stage.closest(".hero") || stage;

  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    destroy();
    onLost?.();
  });

  function destroy() {
    observer.disconnect();
    visibility.disconnect();
    narrow.removeEventListener("change", onShape);
    scheme.removeEventListener("change", onTheme);
    document.removeEventListener("themechange", onTheme);
    document.removeEventListener("visibilitychange", onVisibility);
    hero.removeEventListener("pointermove", onPointerMove);
    hero.removeEventListener("pointerleave", onPointerLeave);
    if (pending) cancelAnimationFrame(pending);
    map.classList.remove("is-moving");
    for (const place of places) {
      place.el.style.removeProperty("--x");
      place.el.style.removeProperty("--y");
      place.el.classList.remove("is-out");
    }
    canvas.remove();
  }

  // Draw the first frame before showing the canvas, so it fades in complete
  resize();
  stage.insertBefore(canvas, map);
  render();
  requestAnimationFrame(() => canvas.classList.add("is-ready"));
  observer.observe(stage);
  visibility.observe(stage);
  narrow.addEventListener("change", onShape);
  scheme.addEventListener("change", onTheme);
  document.addEventListener("themechange", onTheme);
  document.addEventListener("visibilitychange", onVisibility);
  hero.addEventListener("pointermove", onPointerMove);
  hero.addEventListener("pointerleave", onPointerLeave);

  return {
    canvas,
    destroy,
    /**
     * Render a stage shape's opening view at an exact width, for the
     * committed posters (scripts/capture-poster.js), as a PNG data URL with
     * a transparent sky
     * @param {"wide"|"narrow"} shape
     * @param {number} width - Pixels
     * @param {number} lineScale - Pixels per CSS pixel at the width the
     *   poster is meant to be shown, so its lines match the live view
     * @param {[number, number]} frame - Where the stage typically sits in
     *   the hero (fractions of its height), for the sky the edges fade into
     */
    capture(shape, width, lineScale, frame) {
      const height = Math.round(width / MAP_VIEW.shapes[shape].aspect);
      const live = world;
      world = createWorld(terrain, shape);
      const camera = overviewCamera(world, shape, pointsIn(world));
      canvas.width = width;
      canvas.height = height;
      draw(viewProjection(camera), camera, 1, lineScale, frame, null);
      const url = canvas.toDataURL("image/png");
      world = live;
      resize();
      render();
      return url;
    },
    /**
     * Glide to frame a resort, or back to the whole map for null
     * @param {object|null} pin
     * @param {{instant?: boolean}} [options]
     */
    frame(pin, { instant = false } = {}) {
      framed = pin;
      const to = destination();
      if (instant || reduceMotion) {
        glide = null;
        cam = to;
      } else {
        glide = { from: cam, to, start: performance.now() };
      }
      requestRender();
    },
  };
}
