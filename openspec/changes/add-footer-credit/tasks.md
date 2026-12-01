# Tasks

## 1. Baseline

- [x] 1.1 Save a baseline build: run `npm run build`, then copy `dist/` to `.baseline/dist`. Verify the snapshot contains `index.html`, `trailmaps.html`, `about.html` and `feedback.html`.

## 2. Credit markup and mark

- [x] 2.1 Add `src/components/DenverFlag.astro` per design D2: an inline SVG with a `0 0 7 4` viewBox, containing the blue field, the white "M" stripe, the red mountains and the gold disk. It's `aria-hidden` and `focusable="false"`. Verify that `dist/index.html` contains exactly one `class="credit-flag"` SVG, that its shapes match D2's coordinates, and that `Sprite.astro` has no leftover `i-benchmark` symbol.
- [x] 2.2 Add the `<p class="footer-credit">` to `src/layouts/Base.astro`, after `.footer-nav` and outside the `footer` slot, per design D1 and D3. Verify in `dist/`:
  - every `.html` page contains exactly one `class="footer-credit"`
  - the link has `href="https://elevationcode.works"`, `target="_blank"` and `rel="noopener"`, with no `noreferrer` or `nofollow`
  - the link contains the visually hidden " (opens in a new tab)" text
  - "5,280" and "ft" are joined by a non-breaking space
  - on `dist/trailmaps.html`, the credit comes after both the "Trail maps are property of…" note and the footer nav

## 3. Styling and motion

- [x] 3.1 Add the `.footer-credit`, `.credit-mark` and `.credit-flag` styles to the footer section of `src/styles/site.css` per design D4. Verify in the light and dark themes, at 400 px wide and on desktop:
  - the credit sits below the nav, smaller and dimmer than the nav links
  - the flag is centred between two hairlines, with rounded corners and an outline that keeps its edge visible on the navy
  - "Elevation Code Works" never wraps, and the page has no horizontal scroll
- [x] 3.2 Add the hover and focus styles (gold underline) and the D5 motion block. Verify that:
  - hovering the link underlines it in gold and lifts the flag 2 px
  - tabbing to the link shows the focus outline, the underline and the lift
  - with DevTools emulating `prefers-reduced-motion: reduce`, the underline still appears and the flag doesn't move at all

## 4. Integration checks

- [x] 4.1 Run `npm run build` (including its inline-script check) and `npm run lint`, and verify both pass. Run `node scripts/parity-check.js .baseline/dist dist` and verify it reports no differences. It doesn't compare footer text, so any difference means something else changed.
- [x] 4.2 With `npm run preview` and JavaScript disabled in the browser, open `/` and `/about.html`. Verify the credit shows and its link opens `https://elevationcode.works` in a new tab.
- [ ] 4.3 With VoiceOver on, tab to the credit link on `/`. Verify it's announced as "Elevation Code Works (opens in a new tab)", as a link, and that the flag isn't announced.
- [ ] 4.4 On the Netlify deploy preview, follow the credit link from `/trailmaps/aspen.html`. Verify that:
  - it opens in a new tab and the guide stays in the original tab
  - in the new tab's console, `window.opener` is `null`
  - in the Network panel, the request's `Referer` is the preview's origin only, with no `/trailmaps/aspen.html` path
- [ ] 4.5 Run `npm run lighthouse -- <preview-url>`. Verify every page meets every budget, including accessibility 100 on mobile and desktop, and that no page regressed from its last run. Then switch the preview to the dark theme and check the credit text and link with DevTools' contrast checker. Verify both are at least 4.5:1.
- [ ] 4.6 Ask the owner to review the credit on the preview in both themes, on a phone and on desktop. Verify they sign off before merging.

## Workflow follow-up

- After the production deploy, follow the credit link from `https://uphillskico.com`. Confirm the visit shows up in Elevation Code Works' analytics with the guide as the referrer.
- Optional, as a separate change: apply design D5's reduced-motion guard to the "Back to the summit" arrow, which has the same instant jump.
- Archive this change after merge.
