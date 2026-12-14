// Shared utilities for Uphill Ski Colorado
// Used both at build time (Astro components) and in the browser (autocomplete,
// trail map viewer)

/**
 * Escape text for safe use in HTML content and attributes
 * @param {unknown} value - Value to escape
 * @returns {string} Escaped string
 */
export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Extract hostname from URL, removing www. prefix
 * @param {string} url - The URL to extract hostname from
 * @returns {string} The hostname without www. prefix
 */
export function getHostname(url) {
  try {
    return new URL(url).hostname.replace("www.", "");
  } catch {
    if (
      typeof process === "undefined" ||
      process.env?.NODE_ENV !== "production"
    ) {
      console.warn(`Invalid URL: ${url}`);
    }
    return url;
  }
}

/**
 * Turn a resort name into a URL/id friendly slug
 * @param {string} name - Resort name
 * @returns {string} Slug, e.g. "Winter Park" -> "winter-park"
 */
export function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Rank tier used for colouring: 1 = top 5, 2 = 6-10, 3 = 11-15, 4 = the rest
 * @param {number|undefined} rank - The resort rank (1-24)
 * @returns {number} Tier number
 */
export function getRankTier(rank) {
  if (!rank) return 4;
  if (rank <= 5) return 1;
  if (rank <= 10) return 2;
  if (rank <= 15) return 3;
  return 4;
}

/**
 * Generate a compact rank chip (used in autocomplete and trail map cards)
 * @param {number|undefined} rank - The resort rank (1-24)
 * @returns {string} HTML string for the rank chip
 */
export function getRankBadge(rank) {
  if (!rank) return "";
  return `<span class="rank-chip t${getRankTier(rank)}" title="Uphill policy rank #${rank}">${rank}</span>`;
}

const PASS_LABELS = {
  Epic: { short: "Epic", long: "Epic Pass" },
  Ikon: { short: "Ikon", long: "Ikon Pass" },
};

/**
 * Human label for a pass type
 * @param {string} pass - Epic, Ikon or independent
 * @param {boolean} long - Use the long form ("Epic Pass", "Independent")
 * @returns {string} Label
 */
export function getPassLabel(pass, long = false) {
  const label = PASS_LABELS[pass];
  if (label) return long ? label.long : label.short;
  return long ? "Independent" : "Indie";
}

/**
 * Class suffix for a pass type: "epic", "ikon" or "indie"
 * @param {string} pass - The pass type (Epic, Ikon, or independent)
 * @returns {string} Key used in the `pass-<key>` class
 */
export function getPassKey(pass) {
  return PASS_LABELS[pass] ? pass.toLowerCase() : "indie";
}

/**
 * Icon and wording for a resort's policy on uphill while the lifts run. This
 * is the rule, not today's status: say "allowed", never "open", because a
 * resort that allows it may not have opened uphill for the season yet.
 * @param {boolean|null|undefined} access - `operationalHoursAccess`
 * @returns {{ state: string, icon: string, text: string }} Display info
 */
export function getAccessInfo(access) {
  if (access === true) {
    return { state: "is-yes", icon: "sun", text: "Allowed during lift ops" };
  }
  if (access === false) {
    return {
      state: "is-no",
      icon: "moon",
      text: "Not allowed during lift ops",
    };
  }
  return {
    state: "is-unknown",
    icon: "info",
    text: "Lift-ops access unknown",
  };
}

// Shown when a resort's official page says uphill hasn't opened for the season
// (`openForSeason: false`). Nothing is shown otherwise: a missing value means
// we don't know, not that uphill is open.
export const NOT_OPEN_TEXT = "Uphill not open yet";

/**
 * Generate an inline icon referencing the page's SVG sprite
 * @param {string} name - Symbol id without the "i-" prefix
 * @returns {string} HTML string for the icon
 */
export function icon(name) {
  return `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;
}

// The season this guide covers. A resort's `season` records which season its
// official source covers; resorts without one have an undated policy page.
export const CURRENT_SEASON = "2026-27";

// Small deterministic PRNG so generated art is identical on every build
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

/**
 * Bar pattern for a resort's decorative lift-ticket barcode
 * @param {string} seed - Text used to derive the bar pattern
 * @returns {{ width: number, height: number, d: string }} SVG size and path
 */
export function getBarcodePath(seed) {
  const rand = mulberry32(hashString(seed));
  const width = 56;
  const height = 16;
  let x = 0;
  let d = "";
  while (x < width) {
    const bar = [1, 1.5, 2.5][Math.floor(rand() * 3)];
    if (x + bar > width) break;
    d += `M${+x.toFixed(2)} 0h${bar}v${height}h-${bar}z`;
    x += bar + [1, 1.5, 2][Math.floor(rand() * 3)];
  }
  return { width, height, d };
}
