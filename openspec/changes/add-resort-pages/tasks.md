# Tasks

## 1. Resort page route

- [x] 1.1 Save a baseline build of the current (post-`migrate-to-astro`) site for the parity check. Verify the snapshot holds all 5 existing pages (7 now, with About and Feedback).
- [x] 1.2 Add a shared resort page list (slug, name, entry) built from `resorts.json` with `slugify()`. Add a guard that throws on duplicate slugs and names both entries. Verify that a scratch duplicate entry fails the build with both names, and that the real data yields 24 unique slugs.
- [x] 1.3 Create `src/pages/resorts/[slug].astro` with `getStaticPaths()` from that list, using the shared layout. Verify `dist/resorts/` contains exactly 24 `.html` files, e.g. `winter-park.html` and `eldora-mountain-resort.html`.

## 2. Resort page content

- [x] 2.1 Render the page from the shared ticket fact components:
  - `h1` name, rank and pass badge
  - access badge and season stamp
  - schedule and cost (`–` when missing), and note when present
  - the official website link
  - a prominent "Official uphill policy" source link that opens in a new tab

  Verify a page's visible facts match its `resorts.json` entry, and that a stale-season resort (Copper Mountain) shows "Last confirmed 2025–26".
- [x] 2.2 Add the trail map block:
  - for image `trailMap`: a thumbnail linking to the full-size map with `data-trailmap`, opened by the bundled viewer
  - for `.html` `trailMap`: a thumbnail of the resort's first map, linking to its trail map page

  Verify that Winter Park opens the viewer and Aspen Snowmass links to `/trailmaps/aspen.html`.
- [x] 2.3 Add a "Back to the lineup" link to `/#resort-<slug>`. Verify it scrolls to that resort's ticket on the home page.
- [x] 2.4 Add a "Suggest a correction" link to `/feedback.html?resort=<slug>` (from `add-feedback-form`, which landed first; see its `feedback-form` spec, "Site links to the feedback form"). Verify one page's link opens the feedback form with that resort and the correction topic pre-selected.

## 3. Resort page metadata

- [x] 3.1 Generate the title per design D4:
  - with the current season only when `season === CURRENT_SEASON`
  - otherwise the title without a season

  Generate the description from schedule and cost, cut at a word boundary to about 155 characters and leaving out missing fields. Verify Winter Park's title includes 2026–27, Copper Mountain's title has no season, and every description is under about 160 characters.
- [x] 3.2 Set the canonical and `og:url` to `https://uphillskico.com/resorts/<slug>.html`. Verify across all 24 pages that the canonical equals the page's own URL.
- [x] 3.3 Add `SkiResort` JSON-LD (`name`, `url`, `sameAs` website, `address` CO/US) and `BreadcrumbList` JSON-LD (Home → Resort) as `is:inline` `application/ld+json` scripts. Verify the JSON parses on every page, has no properties beyond these, and that Google's Rich Results Test accepts one sample page.
  - Implemented, and the JSON-LD checks pass on all 24 pages. The owner ran the Rich Results Test on the live `/resorts/winter-park.html` on 2026-12-26, and it passed.
- [x] 3.4 Change the home page `ItemList` items to use the on-site resort page `url`, with the official website in `sameAs`. Verify the parsed ItemList URLs are the top 3 resorts' `/resorts/<slug>.html` URLs.

## 4. Sitemap dates

- [x] 4.1 Add `src/data/page-dates.json`, keyed by resort slug and seeded with the date of the resort's last data edit (`git log -1 --format=%cs -- resorts.json` as the initial value for all). Add the resort pages to the page registry with these dates. Verify `/sitemap.xml` lists 29 URLs (31 now that the About and Feedback pages exist), that its `<loc>` set equals the set of canonical URLs, and that two builds produce byte-identical sitemaps.
- [x] 4.2 Add a build check that fails when a resort has no date, or when `page-dates.json` has a slug with no resort. Verify both failure cases with scratch edits.
- [x] 4.3 Document in `README.md` that editing a resort entry means updating its `page-dates.json` date. Verify the README section names the file and the build check.

## 5. Linking from existing pages

- [x] 5.1 Make the ticket name (`h3`) a link to the resort page, without changing the existing policy, trail map and website links. Verify that the ticket actions behave as before in `astro preview`, and that the parity check shows only the new name links and the ItemList URL changes on `/`.
- [x] 5.2 Add a link to the resort page on `/trailmaps/{aspen,monarch,cooper}.html`. Verify each links to `aspen-snowmass.html`, `monarch-mountain.html` and `ski-cooper.html` respectively.

## 6. Headers

- [x] 6.1 Add `/resorts/*.html` to the must-revalidate rules in `public/_headers`. Verify by reading the file that no rule matching `/resorts/*.html` sets `immutable`.

## 7. Integration verification

- [x] 7.1 Run `npm run build`, including the inline-script, slug and date checks, and the parity check against the baseline from 1.1. Verify that the existing pages differ only by the ticket name links and the ItemList URLs, and that the only new paths are the 24 `/resorts/<slug>.html` pages.
- [x] 7.2 On a Netlify deploy preview:
  - run `scripts/url-matrix.js` and diff it against the post-migration matrix; the existing URLs should be unchanged
  - check that `/resorts/winter-park.html` returns 200 with must-revalidate caching
  - check that the CSP header is unchanged

  Checked on production on 2026-12-26. The saved matrix was gone, so the results were compared with the Netlify behaviour recorded in the `migrate-to-astro` design; they match. The CSP equals the one in `public/_headers` before this change.
- [x] 7.3 On the deploy preview, load Copper Mountain, Aspen Snowmass and Winter Park in light and dark themes at about 400px and desktop widths. Verify the layout, the viewer and the links work, with no CSP violations or console errors.
  - Checked on `astro preview` (no `_headers`, so no CSP): layout in both themes at 400px and 1280px, the viewer, the lineup, policy, trail map and feedback links all work, with no console errors. Repeated on production on 2026-12-26: links, viewer and themes work, with no CSP violations or console errors.
  - That run found two light-theme bugs: the pass badge was too faint on the hero (Ikon about 3.1:1, Indie about 1.1:1), and a 1 px line showed under the hero's ridge edge. Both are fixed in `resort.css` and checked on `astro preview` on all 24 pages, in both themes at 400px and 1280px: badge contrast is at least 4.5:1 and the line is gone. Confirmed on production on 2026-12-26 on Copper Mountain, Aspen Snowmass, Winter Park and Loveland: badge contrast is at least 4.8:1, there is no line, and there are no CSP or console errors.

## Workflow follow-up

- Prerequisite: archive `migrate-to-astro` first so the modified specs exist.
- Deploy, resubmit `/sitemap.xml`, and run URL Inspection on several resort pages. Watch the indexing of `/resorts/` in the Pages report for 2–4 weeks.
- Archive `add-resort-pages` after review.
