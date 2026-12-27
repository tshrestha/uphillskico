// Hero interactions for Uphill Ski Colorado: the topographic map of resorts
// (pins, flag card, pointer, touch and keyboard selection), snowfall and
// parallax. The 3D terrain view loads later, attaches with attachView() and
// then drives the camera and the pins' positions.

import {
  getAccessInfo,
  getPassLabel,
  getRankTier,
  icon,
  NOT_OPEN_TEXT,
} from "./shared.js";
import { MAP_VIEW, STAGE_NARROW_QUERY } from "./map-camera.js";

const reduceMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;
const finePointer = window.matchMedia("(pointer: fine)").matches;

const isDark = () =>
  document.documentElement.getAttribute("data-theme") === "dark";

// A click or tap this close to a pin's pole (px) hits it; farther is terrain
const HIT_RADIUS = 36;
// How far a previewed pin's pole grows (matches .pin.is-active in home.css)
const LIFT = 12;
// Sideways travel (px) before a touch drag starts previewing resorts
const SCRUB_START = 8;
// The flag's pole length (matches .ridge-flag in home.css)
const FLAG_POLE = 30;

/**
 * Wire up the hero section
 * @param {object} options
 * @param {(slug: string) => void} options.onJump - Called to jump to a ticket
 * @returns {ReturnType<typeof createMap> | { setVisible: () => void }}
 */
export function initHero({ onJump }) {
  const hero = document.querySelector(".hero");
  const stage = document.getElementById("mapStage");
  const map = document.getElementById("map");
  if (!hero || !stage || !map) return { setVisible() {} };

  const snow = initSnow(hero);
  const controller = createMap(stage, map, {
    onJump,
    // Spindrift blows off a pin's head when its resort is chosen
    onActivate: (x, y) => snow.burst(stage.offsetLeft + x, stage.offsetTop + y),
  });
  initAtmosphere(hero);
  initPoster(stage);
  loadTerrain(hero, controller);
  return controller;
}

/* --------------------------------------------------------------------------
   Poster: the prerendered map picks its theme by the system setting. When
   the visitor has chosen the other theme here, point the sources at it.
   -------------------------------------------------------------------------- */
function initPoster(stage) {
  const sources = [...stage.querySelectorAll(".map-poster source")];
  if (!sources.length) return;
  const original = new Map(sources.map((s) => [s, s.media]));
  const sync = () => {
    const theme = document.documentElement.getAttribute("data-theme");
    for (const source of sources) {
      if (!theme) source.media = original.get(source);
      else if (source.dataset.theme === theme) {
        source.media = source.dataset.shape;
      } else source.media = "not all";
    }
  };
  sync();
  document.addEventListener("themechange", sync);
}

/* --------------------------------------------------------------------------
   3D terrain: loaded only after the page has loaded, when the browser is
   idle and the hero is on screen, and only where WebGL2 works. Until then
   (and without it) the poster and pins are the whole map.
   -------------------------------------------------------------------------- */
function loadTerrain(hero, controller) {
  // scripts/capture-poster.js opens /?poster to render the committed posters
  const capturing = new URLSearchParams(window.location.search).has("poster");
  let started = false;
  let visible = false;
  let idle = false;

  // A link to something further down (/#resorts, /#resort-vail) scrolls
  // there after the page loads; wait for that before judging whether the
  // hero is on screen, so deep links never load the 3D view behind them
  const hash = decodeURIComponent(window.location.hash.slice(1));
  const target = hash && document.getElementById(hash);
  let settled = !target || hero.contains(target);

  const start = async () => {
    started = true;
    observer.disconnect();
    if (!document.createElement("canvas").getContext("webgl2")) return;
    try {
      const { createTerrainView } = await import("./terrain3d.js");
      const view = await createTerrainView({
        controller,
        onLost: () => controller.detachView(),
      });
      if (view) {
        controller.attachView(view);
        if (capturing) window.__mapCapture = view.capture;
      }
    } catch (error) {
      // The poster and pins keep working without the 3D view
      console.error("Hero map 3D view failed to load", error);
    }
  };

  // Start once the browser is idle, if the hero is still on screen then
  const maybeStart = () => {
    if (started || idle || !visible || !settled) return;
    idle = true;
    const run = () => {
      idle = false;
      if (visible && !started) start();
    };
    if ("requestIdleCallback" in window) {
      requestIdleCallback(run, { timeout: 2000 });
    } else setTimeout(run, 200);
  };

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    maybeStart();
  });

  const begin = () => {
    if (capturing) {
      start();
      return;
    }
    observer.observe(hero);
    if (!settled) {
      const settle = () => {
        if (settled) return;
        settled = true;
        maybeStart();
      };
      window.addEventListener("scrollend", settle, { once: true });
      setTimeout(settle, 1500);
    }
  };
  if (document.readyState === "complete") begin();
  else window.addEventListener("load", begin, { once: true });
}

/* --------------------------------------------------------------------------
   Map: one pin per resort. Hover or drag to preview, click, tap or arrow
   keys to select (the 3D view frames the selection), and the flag card or
   a second click to jump to the resort's ticket.
   -------------------------------------------------------------------------- */
function createMap(stage, map, { onJump, onActivate }) {
  const flag = document.getElementById("ridgeFlag");
  const card = document.getElementById("ridgeFlagCard");
  const jumpLink = document.getElementById("ridgeFlagLink");
  const pageLink = document.getElementById("ridgeFlagPage");
  const pageNameEl = document.getElementById("ridgeFlagPageName");
  const rankEl = document.getElementById("ridgeFlagRank");
  const nameEl = document.getElementById("ridgeFlagName");
  const metaEl = document.getElementById("ridgeFlagMeta");
  const narrow = window.matchMedia(STAGE_NARROW_QUERY);

  // South to north, as prerendered
  const pins = [...map.querySelectorAll(".pin")].map((el) => ({
    el,
    slug: el.dataset.slug,
    page: el.dataset.page,
    name: el.dataset.name,
    rank: Number(el.dataset.rank),
    pass: el.dataset.pass,
    access: el.dataset.access,
    notOpen: "notOpen" in el.dataset,
    lat: Number(el.dataset.lat),
    lng: Number(el.dataset.lng),
    elevation: Number(el.dataset.elev),
    pole: Number(el.style.getPropertyValue("--ph")) / 100,
    // Position from the 3D view, in stage fractions; null until it attaches
    live: null,
  }));

  // Scripts make the map one slider control; the links remain for no-JS
  map.setAttribute("role", "slider");
  map.setAttribute("tabindex", "0");
  map.setAttribute("aria-label", "Explore resorts on the map");
  map.setAttribute("aria-describedby", "ridge-hint");
  map.setAttribute("aria-valuemin", "1");
  map.setAttribute("aria-valuemax", String(pins.length));
  map.setAttribute("aria-orientation", "horizontal");
  pins.forEach((p) => p.el.setAttribute("tabindex", "-1"));

  let size = { w: stage.clientWidth, h: stage.clientHeight };
  let active = null; // the resort on the flag card
  let selected = null; // the resort the camera frames
  let visible = null;
  let view = null;
  let press = null;
  let lastPress = null;
  let scrubbing = false;
  const listeners = new Set();

  const isVisible = (p) => !visible || visible.has(p.slug);

  // "Zoom out": only with the 3D view, and only while a resort is framed
  let zoomButton = null;
  const syncZoomButton = () => {
    const hidden = !(view && selected);
    if (!zoomButton || zoomButton.hidden === hidden) return;
    zoomButton.hidden = hidden;
    // The flag card keeps clear of the button
    placeFlag();
  };
  const notify = () => {
    syncZoomButton();
    listeners.forEach((fn) => fn({ active, selected }));
  };

  // Where a pin stands now, in stage pixels: its base and pole height
  function geometry(p) {
    if (p.live) {
      return {
        x: p.live.x * size.w,
        y: p.live.y * size.h,
        pole: p.live.pole * size.h,
      };
    }
    const [kx, ky] = narrow.matches ? ["--nx", "--ny"] : ["--wx", "--wy"];
    const css = (name) => Number(p.el.style.getPropertyValue(name)) / 100;
    return { x: css(kx) * size.w, y: css(ky) * size.h, pole: p.pole * size.h };
  }

  /* ---- Flag card ---- */
  function placeFlag() {
    if (!active) return;
    const g = geometry(active);
    const px = g.x;
    // Above the pin's head, or below its base when above would reach into
    // the title band
    const head = g.y - g.pole - LIFT;
    const shape = narrow.matches ? "narrow" : "wide";
    const band = MAP_VIEW.shapes[shape].titleBand * size.h;
    const below = head - FLAG_POLE - card.offsetHeight < band;
    flag.style.setProperty("--fx", `${px}px`);
    flag.style.setProperty("--fy", `${below ? g.y : head}px`);
    flag.classList.toggle("is-below", below);

    // Keep the card inside the stage while the pole stays on the pin
    const half = card.offsetWidth / 2;
    const margin = 12;
    let shift = 0;
    if (px - half < margin) shift = margin - (px - half);
    else if (px + half > size.w - margin) shift = size.w - margin - (px + half);
    card.style.setProperty("--shift", `${shift}px`);
    // Hanging below its pin, the card can reach the stage's foot or the
    // "Zoom out" button: pull it back up clear of them
    let floor = size.h - margin;
    if (
      zoomButton &&
      !zoomButton.hidden &&
      px + shift + half > zoomButton.offsetLeft - margin
    ) {
      floor = zoomButton.offsetTop - 8;
    }
    const bottom = below ? g.y + FLAG_POLE + card.offsetHeight : 0;
    const lift = Math.min(0, floor - bottom);
    card.style.setProperty("--lift", `${lift}px`);
  }

  // What the flag card says about access: that uphill isn't open for the
  // season yet when the resort says so, otherwise the lift-ops policy
  const accessInfo = (p) =>
    p.notOpen
      ? { icon: "clock", text: NOT_OPEN_TEXT }
      : getAccessInfo({ true: true, false: false }[p.access]);

  function describe(p) {
    const access = accessInfo(p).text.toLowerCase();
    return `${p.name}, rank ${p.rank}, ${getPassLabel(p.pass, true)}, ${access}`;
  }

  const lastPuff = new Map();
  function setActive(p, { pop = true } = {}) {
    if (!p || p === active) return;
    active?.el.classList.remove("is-active");
    active = p;
    p.el.classList.add("is-active");

    rankEl.textContent = p.rank;
    rankEl.className = `rank-chip t${getRankTier(p.rank)}`;
    nameEl.textContent = p.name;
    const access = accessInfo(p);
    metaEl.innerHTML = `${getPassLabel(p.pass)} · ${icon(access.icon)}${access.text}`;
    jumpLink.href = `#resort-${p.slug}`;
    pageLink.href = p.page;
    pageNameEl.textContent = p.name;

    flag.hidden = false;
    placeFlag();
    if (pop && !reduceMotion) {
      card.classList.remove("pop");
      void card.offsetWidth;
      card.classList.add("pop");
    }

    const now = performance.now();
    if (!reduceMotion && now - (lastPuff.get(p) ?? 0) > 700) {
      lastPuff.set(p, now);
      const g = geometry(p);
      onActivate(g.x, g.y - g.pole - LIFT);
    }

    map.setAttribute("aria-valuenow", String(pins.indexOf(p) + 1));
    map.setAttribute("aria-valuetext", describe(p));
    notify();
  }

  function clearActive() {
    active?.el.classList.remove("is-active");
    active = null;
    flag.hidden = true;
    map.removeAttribute("aria-valuenow");
    map.removeAttribute("aria-valuetext");
    notify();
  }

  /* ---- Selection, framing and jumping ---- */
  function select(p, { instant = false } = {}) {
    if (!p || !isVisible(p)) return;
    selected = p;
    setActive(p);
    view?.frame(p, { instant });
    notify();
  }

  function zoomOut({ instant = false } = {}) {
    if (!selected) return false;
    selected = null;
    view?.frame(null, { instant });
    notify();
    return true;
  }

  function jump() {
    if (active && isVisible(active)) onJump(active.slug);
  }

  /* ---- Picking ---- */
  // The visible pin whose pole passes closest to a point, and how close
  function nearest(clientX, clientY, verticalWeight = 1) {
    const rect = stage.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    let best = null;
    let distance = Infinity;
    for (const p of pins) {
      // Skip pins filtered out, and pins the camera has left out of view
      if (!isVisible(p) || p.live?.out) continue;
      const g = geometry(p);
      const top = g.y - g.pole - LIFT;
      const cy = Math.max(top, Math.min(g.y, y));
      const d = Math.hypot(g.x - x, (cy - y) * verticalWeight);
      if (d < distance) {
        distance = d;
        best = p;
      }
    }
    return { pin: best, distance };
  }

  /* ---- Pointer and touch ---- */
  map.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".flag-card")) return;
    press = { x: e.clientX, y: e.clientY, type: e.pointerType };
    lastPress = { ...press, time: performance.now() };
    scrubbing = false;
  });

  map.addEventListener("pointermove", (e) => {
    if (e.target.closest(".flag-card")) return;
    if (e.pointerType === "mouse") {
      // Mouse: always preview the nearest pin; the camera stays put
      const { pin } = nearest(e.clientX, e.clientY);
      if (pin) setActive(pin);
    } else if (press && e.buttons) {
      // Touch: a sideways drag previews each resort the finger passes
      if (!scrubbing && Math.abs(e.clientX - press.x) > SCRUB_START) {
        scrubbing = true;
      }
      if (scrubbing) {
        const { pin } = nearest(e.clientX, e.clientY, 0.35);
        if (pin) setActive(pin);
      }
    }
  });

  const release = () => {
    press = null;
  };
  map.addEventListener("pointerup", release);
  map.addEventListener("pointercancel", release);

  map.addEventListener("click", (e) => {
    if (e.target.closest(".flag-card")) return;
    // Pins are links for visitors without scripts; here a click selects
    e.preventDefault();
    if (scrubbing) {
      scrubbing = false;
      return;
    }
    // Use where the pointer went down: on touch screens the browser moves a
    // tap's click onto the nearest link, which may be a neighbouring pin
    const recent = lastPress && performance.now() - lastPress.time < 1500;
    const { pin, distance } = recent
      ? nearest(lastPress.x, lastPress.y)
      : nearest(e.clientX, e.clientY);
    if (pin && distance <= HIT_RADIUS) {
      if (pin === selected) jump();
      else select(pin);
    } else {
      zoomOut();
    }
  });

  // "Details" beside it is an ordinary link to the resort's page
  jumpLink.addEventListener("click", (e) => {
    e.preventDefault();
    jump();
  });

  /* ---- Keyboard ---- */
  function stepBy(dir) {
    const list = pins.filter(isVisible);
    if (!list.length) return;
    const i = list.indexOf(selected ?? active);
    const next =
      i === -1
        ? list[dir > 0 ? 0 : list.length - 1]
        : list[Math.max(0, Math.min(list.length - 1, i + dir))];
    select(next);
  }

  function choose() {
    if (!active || !isVisible(active)) return;
    if (active === selected) jump();
    else select(active);
  }

  map.addEventListener("keydown", (e) => {
    const keys = {
      ArrowRight: () => stepBy(1),
      ArrowDown: () => stepBy(1),
      ArrowLeft: () => stepBy(-1),
      ArrowUp: () => stepBy(-1),
      Home: () => select(pins.find(isVisible)),
      End: () => select(pins.findLast(isVisible)),
      Enter: choose,
      " ": choose,
    };
    if (keys[e.key]) {
      e.preventDefault();
      keys[e.key]();
    } else if (e.key === "Escape" && zoomOut()) {
      e.preventDefault();
    }
  });

  /* ---- Layout ---- */
  const relayout = () => {
    size = { w: stage.clientWidth, h: stage.clientHeight };
    placeFlag();
  };
  narrow.addEventListener("change", relayout);
  new ResizeObserver(relayout).observe(stage);

  // Show the flag on the top-ranked resort once the pins have risen
  const best = () => pins.filter(isVisible).sort((a, b) => a.rank - b.rank)[0];
  setTimeout(
    () => {
      if (!active) {
        const top = best();
        if (top) setActive(top);
      }
    },
    reduceMotion ? 0 : 1500,
  );

  return {
    pins,
    stage,
    map,
    /**
     * Dim pins that don't match the current filters
     * @param {Set<string>|null} slugs - Visible resort slugs, or null for all
     */
    setVisible(slugs) {
      visible = slugs;
      for (const p of pins) p.el.classList.toggle("is-dim", !isVisible(p));
      if (selected && !isVisible(selected)) zoomOut();
      if (active && !isVisible(active)) {
        const next = best();
        if (next) setActive(next);
        else clearActive();
      } else if (!active) {
        const next = best();
        if (next) setActive(next);
      }
    },
    /**
     * Hand the camera to a 3D view. It frames resorts (or the whole map for
     * null) and reports where pins stand through place().
     * @param {{frame: (pin: object|null, opts: {instant?: boolean}) => void}} v
     */
    attachView(v) {
      view = v;
      stage.classList.add("is-live");
      if (!zoomButton) {
        zoomButton = document.createElement("button");
        zoomButton.type = "button";
        zoomButton.className = "btn btn-solid map-zoom";
        zoomButton.innerHTML = `${icon("fit")}Zoom out`;
        zoomButton.addEventListener("click", () => {
          zoomOut();
          // The button hides itself, so hand focus back to the map
          map.focus({ preventScroll: true });
        });
        stage.append(zoomButton);
      }
      if (selected) view.frame(selected, { instant: true });
      syncZoomButton();
    },
    /** Give the camera back, e.g. when the WebGL context is lost */
    detachView() {
      view = null;
      stage.classList.remove("is-live");
      selected = null;
      for (const p of pins) {
        p.live = null;
        p.el.style.removeProperty("--x");
        p.el.style.removeProperty("--y");
        p.el.classList.remove("is-out");
        p.el.style.setProperty("--ph", (p.pole * 100).toFixed(2));
      }
      placeFlag();
      notify();
    },
    /**
     * Move pins to where the 3D view draws them
     * @param {Map<string, {x: number, y: number, pole: number, z: number}>}
     *   updates - Stage fractions for the base point and pole height
     */
    place(updates) {
      for (const p of pins) {
        const u = updates.get(p.slug);
        if (!u) continue;
        p.live = u;
        const s = p.el.style;
        s.setProperty("--x", (u.x * 100).toFixed(3));
        s.setProperty("--y", (u.y * 100).toFixed(3));
        s.setProperty("--ph", (u.pole * 100).toFixed(3));
        s.setProperty("--z", String(u.z));
        p.el.classList.toggle("is-out", !!u.out);
      }
      placeFlag();
    },
    zoomOut,
    isVisible,
    /** Called with { active, selected } whenever either changes */
    onChange(fn) {
      listeners.add(fn);
    },
  };
}

/* --------------------------------------------------------------------------
   Snowfall: drifts with the cursor; flakes glint in the headlamp after dark.
   burst() throws a puff of spindrift off a pin.
   -------------------------------------------------------------------------- */
function initSnow(hero) {
  const canvas = document.getElementById("snow");
  const ctx = !reduceMotion && canvas?.getContext("2d");
  if (!ctx) return { burst() {} };

  let w = 0;
  let h = 0;
  let flakes = [];
  const puffs = [];
  let running = false;
  let inView = true;
  let wind = 0;
  let gust = 0;
  let lamp = null;
  let lastX = null;

  const spawn = (anywhere) => {
    const r = 0.6 + Math.random() ** 2 * 2.3;
    return {
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : -6,
      r,
      vy: 0.22 + r * 0.3,
      phase: Math.random() * Math.PI * 2,
      sway: 0.25 + Math.random() * 0.5,
      a: 0.3 + Math.random() * 0.5,
    };
  };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(120, Math.max(36, (w * h) / 13000)));
    flakes = Array.from({ length: count }, () => spawn(true));
  }

  function frame() {
    if (!running) return;
    ctx.clearRect(0, 0, w, h);
    gust *= 0.96;
    wind += (gust - wind) * 0.04;
    const dark = isDark();
    ctx.fillStyle = dark ? "#e6ecff" : "#ffffff";

    for (const f of flakes) {
      f.phase += 0.012;
      f.y += f.vy;
      f.x += Math.sin(f.phase) * f.sway * 0.4 + wind * (0.35 + f.r * 0.35);
      if (f.y > h + 6) Object.assign(f, spawn(false));
      if (f.x > w + 6) f.x = -6;
      else if (f.x < -6) f.x = w + 6;

      let alpha = f.a * (dark ? 0.85 : 1);
      let r = f.r;
      if (dark && lamp) {
        const d = Math.hypot(f.x - lamp.x, f.y - lamp.y);
        if (d < 230) {
          const k = 1 - d / 230;
          alpha = Math.min(1, alpha + k * 0.75);
          r += k * 0.6;
        }
      }
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Spindrift: blown east off the pin, slowed by the air, then settling
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.life += 1;
      p.vx *= 0.975;
      p.vy = p.vy * 0.97 + 0.025;
      p.x += p.vx + wind * 0.4;
      p.y += p.vy;
      const k = p.life / p.max;
      if (k >= 1) {
        puffs.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1 + k * 0.8), 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(frame);
  }

  function setRunning(next) {
    if (next === running) return;
    running = next;
    if (running) requestAnimationFrame(frame);
  }

  const sync = () => setRunning(inView && !document.hidden);

  hero.addEventListener("pointermove", (e) => {
    const rect = hero.getBoundingClientRect();
    const x = e.clientX - rect.left;
    lamp = { x, y: e.clientY - rect.top };
    if (lastX !== null) {
      gust = Math.max(-3, Math.min(3, gust + (x - lastX) * 0.02));
    }
    lastX = x;
  });
  hero.addEventListener("pointerleave", () => {
    lamp = null;
    lastX = null;
  });

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    sync();
  }).observe(hero);
  document.addEventListener("visibilitychange", sync);
  resize();
  sync();

  return {
    burst(x, y, count = 18) {
      for (let i = 0; i < count; i++) {
        puffs.push({
          x: x + (Math.random() - 0.5) * 6,
          y: y + Math.random() * 4,
          vx: 0.3 + Math.random() * 2.2,
          vy: -0.3 - Math.random() * 1.5,
          r: 0.7 + Math.random() * 1.6,
          life: 0,
          max: 45 + Math.random() * 45,
        });
      }
    },
  };
}

/* --------------------------------------------------------------------------
   Atmosphere: headlamp follows the cursor, layers drift with it
   -------------------------------------------------------------------------- */
function initAtmosphere(hero) {
  if (!finePointer) return;
  const copy = hero.querySelector(".hero-copy");
  const sky = hero.querySelector(".sky");
  let frame = null;
  let pending = null;

  hero.addEventListener("pointerenter", () => hero.classList.add("lamp-on"));
  hero.addEventListener("pointerleave", () => {
    hero.classList.remove("lamp-on");
    pending = { x: 0, y: 0, reset: true };
    schedule();
  });

  hero.addEventListener("pointermove", (e) => {
    const rect = hero.getBoundingClientRect();
    pending = {
      mx: e.clientX - rect.left,
      my: e.clientY - rect.top,
      x: (e.clientX - rect.left) / rect.width - 0.5,
      y: (e.clientY - rect.top) / rect.height - 0.5,
    };
    schedule();
  });

  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      if (!pending) return;
      const { x, y, mx, my } = pending;
      if (mx !== undefined) {
        hero.style.setProperty("--mx", `${mx}px`);
        hero.style.setProperty("--my", `${my}px`);
      }
      if (!reduceMotion) {
        copy.style.transform = `translate3d(${x * 10}px, ${y * 4}px, 0)`;
        sky.style.transform = `translate3d(${x * -8}px, ${y * -4}px, 0)`;
      }
    });
  }
}
