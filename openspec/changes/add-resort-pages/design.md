# Design

## Context

See proposal.md for the reasons behind this change. This design assumes `migrate-to-astro` is implemented and archived. It builds on that change's static `build.format: 'file'` output, shared layout, page registry (canonical URLs, sitemap and `lastmod`), the ticket, badge and season-stamp components, `astro:assets` trail map images and the strict CSP build check.

Current facts:
- **24 resorts** in `resorts.json`, with unique slugs from `slugify()` (e.g. `winter-park`, `eldora-mountain-resort`).
- **Trail map links.** 21 resorts point `trailMap` at a single image. Three (Aspen Snowmass, Monarch Mountain, Ski Cooper) point at a multi-map trail map page (`/trailmaps/{aspen,monarch,cooper}.html`).
- **Data rule.** Resort facts must come from each resort's official source. Stale data is labelled "Last confirmed <season>" and is never presented as current.

## Goals / Non-Goals

**Goals:**
- **Each resort page can rank** for "<resort> uphill policy" style searches.
- **No effect on how existing pages perform** in Search.
- **No new upkeep.** A resort's page updates whenever its `resorts.json` entry does.

**Non-Goals:**
- **New resort content**, such as descriptions, photos, directions or parking.
- **New fields in `resorts.json`.**
- **Merging the multi-map trail map pages into resort pages.**
- **Per-resort share images.** All pages keep the single site share image.

## Decisions

### D1. One dynamic route
`src/pages/resorts/[slug].astro` uses `getStaticPaths()` over `resorts.json`, with `slugify(name)` as the param. With `build.format: 'file'` this emits `dist/resorts/<slug>.html`.
- The page list is built once and shared with the page registry. The sitemap and canonical URLs then use the same source.
- A build-time guard throws on duplicate slugs and names both entries.
- **Rejected:** `/resorts/<slug>/` directory URLs. They don't match the site's `.html` form, and Netlify would add slash-variant redirects for them.

### D2. Page composition reuses the ticket's pieces
The resort page uses the same fact components as the ticket: pass badge, access badge, season stamp, schedule and cost facts, note. Laid out as a single-resort detail page, it has:
- a header with the resort name (`h1`), rank and pass
- a status row with access and the season stamp
- the facts
- a prominent **"Official uphill policy"** button, labelled as the source
- the resort website link
- the trail map block
- a "Back to the lineup" link to `/#resort-<slug>`

Missing fields render `–`, as tickets do. No text is added that isn't in the data. Only the season label and the source label are fixed wording.
- **Rejected:** a bigger stand-alone ticket graphic. It's visually heavier than the content needs, and a separate layout invites drift.

### D3. Trail map block mirrors ticket behaviour
- **Image `trailMap`:** a thumbnail (`<Image>`, width 600) linking to the processed full-size image with `data-trailmap`. The existing viewer binding opens it in the zoomable viewer.
- **`.html` `trailMap`:** a thumbnail of that resort's first map from the trail map data, linking to the trail map page.

The viewer script is the same bundled module used on the home page, so there are no inline scripts and the CSP check still passes.

### D4. Metadata derived per resort
- **Title, current season:** `<Name> Uphill Policy <season> | Uphill Ski Colorado`, when `season === CURRENT_SEASON`.
- **Title, otherwise:** `<Name> Uphill Policy | Uphill Ski Colorado`. A stale page never claims the current season.
- **Description:** `<Name> uphill access: <schedule>. <cost>.`, cut at a word boundary to about 155 characters. If a field is missing, it's left out.
- **Canonical, `og:url`:** `https://uphillskico.com/resorts/<slug>.html`.
- **Share image:** the site share image.
- **Rejected:** a hand-written description per resort, which breaks the source-data rule and needs upkeep.

### D5. Structured data limited to what the data supports
- **`SkiResort`:**
  - `name`
  - `url` (resort page)
  - `sameAs` (official `website`)
  - `address` (`addressRegion: CO`, `addressCountry: US`, as the home page ItemList already uses)
- **`BreadcrumbList`:** Home → Resort.
- **Home `ItemList`:** each item's `url` becomes the on-site resort page, and the official website moves to `sameAs`.
- **Rejected:** `openingHoursSpecification` or `offers` parsed from the free-text `schedule` and `cost`. Turning prose like "5am-8:30am & 4:30pm-10pm" into structured hours means interpreting it, which risks inventing facts and getting a structured data warning.

### D6. Sitemap `lastmod` per resort page
The `migrate-to-astro` page registry holds explicit `lastmod` values. Resort pages get theirs from a small committed map keyed by slug, `src/data/page-dates.json`.
- It lives outside `resorts.json`, so resort facts stay separate from site bookkeeping.
- Whoever edits a resort's entry also updates its date. The 2026-27 data refresh workflow already touches entries one at a time.
- A build check fails if a resort has no date, or if the map has a slug with no resort.
- **Rejected:** build time as `lastmod`, which is inaccurate on every deploy and gets ignored by Google.
- **Rejected:** git commit dates of `resorts.json`. One edit would bump all 24 pages, and the result depends on how deep Netlify's clone is.
- **Rejected:** leaving out `lastmod`. That's allowed, but it gives up a useful recrawl signal after the season refresh.

### D7. Linking
- **Home page tickets.** The ticket name (`h3`) becomes a link to the resort page. The existing "Uphill policy" and "Trail map" actions and the `ticket-site` website link are unchanged.
- **Mountain-range jump.** Unchanged: it still scrolls to the ticket.
- **Trail map pages.** Each `/trailmaps/<resort>.html` adds a link to its resort page.
- The `/` canonical stays `/`. The home page is a summary of all resorts, and each resort page is canonical for that resort's own detail. Neither copies the other, so they don't compete as duplicates.

### D8. Headers
Add `/resorts/*.html` to the `_headers` must-revalidate rules, alongside the other HTML pages. The default CSP and security headers already apply through `/*`.

## Risks / Trade-offs

- **[Short pages get "Crawled - currently not indexed" as low value]** → Each page has unique, sourced facts, a specific title and structured data. Watch the Search Console Pages report for `/resorts/`. Not every page needs to be indexed for the change to pay off, and padding pages with filler is ruled out by the data rule.
- **[Resort pages compete with the home page for broad "Colorado uphill" searches]** → Resort titles and descriptions are resort-specific. The home page keeps the broad, multi-resort targeting.
- **[A resort rename changes its slug and so its URL]** → Renames are rare. If one happens, a single 301 from the old resort URL is the one justified redirect, recorded in `_redirects` at that time. `page-dates.json` must be updated in the same edit, and the build check enforces that.
- **[A forgotten `page-dates.json` update leaves `lastmod` stale]** → The impact is limited to slower recrawl of that page. It can be caught in review of resort data edits.
- **[Extra ticket links add noise for screen readers]** → The name link is the ticket's first link, with a resort-specific accessible name. Existing actions keep their current labels.

## Migration Plan

1. Implement on a branch.
2. Run the `migrate-to-astro` parity script. Every existing page must be unchanged, except for the ticket name links and the ItemList `url` values.
3. Check the CSP and slug and date build checks pass.
4. On a Netlify deploy preview:
   - Spot-check several resort pages, including a stale-season one (e.g. Copper Mountain) and a multi-map one (Aspen Snowmass).
   - Run Google's Rich Results Test on one resort page.
   - Check the URL matrix for existing pages is unchanged.
5. Deploy, resubmit `/sitemap.xml`, and run URL Inspection on a few resort pages. Monitor indexing of `/resorts/` for 2–4 weeks.
6. **Rollback:** Netlify instant rollback. The new URLs would then 404, which is harmless for pages that are only days old.
