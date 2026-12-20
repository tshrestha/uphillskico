// The resort pages (/resorts/<slug>.html): one per entry in resorts.json.
// Shared by the page route, the page registry (canonical URLs and the
// sitemap) and the pages that link to resort pages, so they all agree.
//
// Each page's sitemap date comes from src/data/page-dates.json, keyed by slug.
// Update a resort's date there whenever its resorts.json entry changes. The
// build fails if a resort has no date, or the file has a slug with no resort.

import resorts from "../../resorts.json" with { type: "json" };
import pageDates from "./page-dates.json" with { type: "json" };
import { slugify } from "../shared.js";

/**
 * Public path of a resort's page
 * @param {string} slug - Resort slug, from slugify(name)
 * @returns {string} e.g. "/resorts/winter-park.html"
 */
export const resortPath = (slug) => `/resorts/${slug}.html`;

/**
 * Build the resort page list, failing on slug collisions
 * @param {{ name: string }[]} entries - resorts.json entries
 * @returns {{ slug: string, name: string, path: string, resort: object }[]}
 */
export function buildResortPages(entries) {
  const bySlug = new Map();
  for (const resort of entries) {
    const slug = slugify(resort.name);
    const other = bySlug.get(slug);
    if (other) {
      throw new Error(
        `Resorts "${other.name}" and "${resort.name}" in resorts.json have the same slug "${slug}"; each resort page needs a unique URL`,
      );
    }
    bySlug.set(slug, {
      slug,
      name: resort.name,
      path: resortPath(slug),
      resort,
    });
  }
  return [...bySlug.values()];
}

/**
 * Check that every resort page has a date and every date has a resort page
 * @param {{ slug: string, name: string }[]} list - Resort pages
 * @param {Record<string, string>} dates - page-dates.json
 */
export function checkPageDates(list, dates) {
  const slugs = new Set(list.map((p) => p.slug));
  const missing = list.filter((p) => !dates[p.slug]);
  const unknown = Object.keys(dates).filter((slug) => !slugs.has(slug));
  const invalid = Object.entries(dates).filter(
    ([, date]) => !/^\d{4}-\d{2}-\d{2}$/.test(date),
  );
  const problems = [
    ...missing.map((p) => `no date for "${p.slug}" (${p.name})`),
    ...unknown.map((slug) => `"${slug}" matches no resort in resorts.json`),
    ...invalid.map(([slug, date]) => `"${slug}" has an invalid date "${date}"`),
  ];
  if (problems.length) {
    throw new Error(
      `src/data/page-dates.json is out of step with resorts.json:\n  ${problems.join("\n  ")}`,
    );
  }
}

export const resortPages = buildResortPages(resorts);
checkPageDates(resortPages, pageDates);

/** Sitemap date for each resort page, keyed by slug */
export const resortPageDates = pageDates;

/**
 * The resort page whose trail map is a resort trail map page
 * @param {string} id - Trail map page id, e.g. "aspen" for /trailmaps/aspen.html
 */
export function getResortPageForMapPage(id) {
  const page = resortPages.find(
    (p) => p.resort.uphillPolicy?.trailMap === `/trailmaps/${id}.html`,
  );
  if (!page) {
    throw new Error(
      `No resort in resorts.json has "/trailmaps/${id}.html" as its trailMap`,
    );
  }
  return page;
}
