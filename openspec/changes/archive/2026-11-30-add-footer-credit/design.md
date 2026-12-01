# Design

## Context

See proposal.md for why. The requirements are in `specs/site-footer/spec.md`.

Every page renders its footer from `src/layouts/Base.astro`:
- a ridge silhouette on top
- a `footer` slot for page-specific notes
- the footer nav, which ends with "Back to the summit"

The footer is navy (`--foot-bg`) with `--foot-ink` text. Nav links are `#eef2ff` at weight 650, and get a `--gold` underline on hover. Focus uses the global `:focus-visible` outline in `--focus`, which is orange or gold and stands out clearly on the navy.

Icons come from the shared sprite (`Sprite.astro`) through `<Icon name="…" />`. They are stroked in `currentColor`, with no fill, and are `aria-hidden`. The critical CSS defines `.visually-hidden` on every page.

The global reduced-motion rule only shortens transitions to 0.01 ms, so a hover transform still applies, just instantly.

## Goals / Non-Goals

**Goals:**
- A credit that reads as a quiet signature: smaller and dimmer than the nav, with one small accent, the flag.
- No new request, font, image or script, so the page budgets are unaffected.
- One place to change the wording or URL.

**Non-Goals:**
- Changing the footer nav, the ridge or the page-specific notes.
- Fixing the "Back to the summit" arrow's instant jump under reduced motion. It has the same pre-existing behaviour; see Risks.

## Decisions

### D1. Placement and markup
The credit goes in `Base.astro`, inside `.footer-inner`, after `.footer-nav` and outside the `footer` slot. That way every page gets it, and no page can drop or reorder it.

```html
<p class="footer-credit">
  <span class="credit-mark" aria-hidden="true"><DenverFlag /></span>
  Built at 5,280&nbsp;ft by
  <a href="https://elevationcode.works" target="_blank" rel="noopener">Elevation Code Works<span class="visually-hidden"> (opens in a new tab)</span></a>
</p>
```

- A single `<p>` keeps the line as one phrase for screen readers.
- `credit-mark` is a block on its own row, with the hairlines either side of it.
- The non-breaking space keeps "5,280 ft" together on narrow screens.
- **Rejected:** the `footer` slot, because each page would have to repeat the credit.
- **Rejected:** a separate `<div>` for the mark outside the `<p>`. It's not needed, since the span is `aria-hidden` and styled as a block.

### D2. The mark is the Denver city flag, drawn inline
`src/components/DenverFlag.astro` renders the flag as an inline SVG with a `0 0 7 4` viewBox (the flag's 4:7 usage proportions), marked `aria-hidden` and `focusable="false"`. The flag pairs with the line: 5,280 ft is Denver's elevation, and the business is in Denver. Its sun over mountains also suits a footer that already has a ridge, while still reading as a flag rather than a copy of the Uphill Ski CO logo.

**Geometry.** Denver publishes no construction sheet. The drawing follows John M. Purcell, *American City Flags*, Raven 9–10 (2002–03), which FOTW also quotes. On a 4 × 7 field:
- **Stripe top edge:** starts 1.25 units above the base at the hoist and the fly, rises to 2.75 units at two peaks 1.75 units in from each edge, and dips back to 1.25 at the centre. That's an outspread "M".
- **Stripe width:** 0.67 units, measured across the stripe. At the M's slope this is about 0.88 units vertically, which also matches Raven's drawing.
- **Disk:** 1.5 units across, centred in the upper field at (3.5, 1.0) from the top-left.

**Colours.** No official values exist. FOTW says they match the Colorado flag, so the drawing uses blue `#002868`, red `#BF0A30`, white and gold `#FFD700`.

- **Rejected:** a sprite symbol. Sprite icons are single-colour strokes styled by `.i` (`fill: none`, `stroke: currentColor`), and a flag needs its own fills.
- **Rejected:** the survey triangle (triangle with a centre dot) first planned here. In gold at 16 px it reads as a ⚠ warning sign. Muted, it's fine, but it says less than the flag.
- **Rejected:** the Colorado flag. Its blue stripes merge into the navy footer, and it names the guide's subject (Colorado) rather than where the maker works (Denver).
- **Rejected:** the Colorado "C" alone. It's very recognizable, but has the same subject-versus-maker problem. In the footer's own colours, it reads as Pac-Man.
- **Rejected:** Wikimedia's flag SVG. It's 5:3 with different peak positions, so it doesn't match the published construction.

### D3. Link behaviour: new tab, keep the referrer
The link uses `target="_blank" rel="noopener"`, with no `noreferrer` and no `nofollow`.
- **New tab:** this matches the site's other outside links, and the visitor keeps their place in the guide.
- **Referrer:** the site's `Referrer-Policy` (header and meta) is `strict-origin-when-cross-origin`, so the business site receives only the guide's origin. Adding `noreferrer`, the site's usual choice, would hide that source from the business's analytics, with no privacy gain.
- **`noopener`:** modern browsers already imply it for `_blank`. It's stated anyway for older browsers and for anyone reading the code.
- **No `nofollow`:** the link is a genuine ownership credit, not a paid placement.

The new-tab hint is hidden text inside the link, so the accessible name is "Elevation Code Works (opens in a new tab)". It contains the visible text, which keeps `label-content-name-mismatch` green.
- **Rejected:** an `aria-label`, as `PolicyLink` uses. It repeats the visible text, and the two can drift apart.
- **Rejected:** a visible `arrow-up-right` icon after the name. A second icon crowds a line meant to be quiet, and the flag is already the accent.

### D4. Styling
New rules go in the footer section of `src/styles/site.css`, using existing tokens only:
- **Container:** `.footer-credit` sits about `1.75rem` below the nav, at roughly `0.8125rem` in `--foot-ink`. Don't fade it below about 0.8 opacity, which is the level `.footer-secondary` already uses and still passes AA.
- **Link:** `#eef2ff` at weight 650, `white-space: nowrap`, with the nav's underline treatment on `:hover` and `:focus-visible`: `--gold` decoration and a `4px` underline offset. The global `:focus-visible` outline stays.
- **Mark row:** `.credit-mark` is a centred flex row. Its `::before` and `::after` are short 1px hairlines, about `2.5rem` wide, in `currentColor` at low opacity. The flag sits between them:
  - size: `1.75rem` × `1rem`, which is 4:7
  - corners: 2px radius
  - outline: 1px in `currentColor` at low opacity, so the dark blue field doesn't merge into the navy footer

### D5. Motion that respects reduced motion
The flag rises 2 px when the link is hovered or focused:

```css
@media (prefers-reduced-motion: no-preference) {
  .credit-flag { transition: transform 0.3s var(--ease-spring); }
  .footer-credit:has(a:hover, a:focus-visible) .credit-flag { transform: translateY(-2px); }
}
```

The transform itself is only applied when the visitor hasn't asked for reduced motion. The global rule only shortens transitions, so without this guard the flag would still jump. The codebase already uses `:has()` (`feedback.css`). Browsers without it just don't animate, and the underline still works.
- **Rejected:** putting the mark inside the link so a plain `a:hover .i` selector works. The link would span two rows and include the hairlines, and the spec makes only the business name a link.

## Risks / Trade-offs

- **[The footer gets busier]** → Small, muted type with one accent, set apart by spacing and hairlines. Check both themes at 400 px and on desktop.
- **[The flag is the only full-colour element in the footer]** → It's kept to 16 px tall, with an outline, between hairlines. The owner reviews it on the preview (task 4.6).
- **[The flag's colours and exact proportions aren't official city values]** → D2 cites its source. At 16 px, small differences don't show. If Denver publishes a spec, update the four shapes in `DenverFlag.astro`.
- **[A contrast or label regression fails the 100 accessibility budget]** → D3's hidden text keeps the label matched, and D4's colours stay at or above the existing footer contrast. A task runs the Lighthouse audit on the deploy preview.
- **[The business URL changes]** → It lives in one place, `Base.astro`.
- **[The "Back to the summit" arrow still jumps under reduced motion]** → Pre-existing and out of scope. If wanted, it's a one-line follow-up that applies the D5 guard to `.to-top`.

## Migration Plan

A static deploy, with no data or URL changes. To roll back, revert the commit.
