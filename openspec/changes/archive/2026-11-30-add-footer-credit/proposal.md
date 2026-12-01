# Proposal

## Why

Uphill Ski Colorado is built and maintained by its owner's software business, Elevation Code Works, but nothing on the site says so. A quiet credit in the shared footer tells visitors who made the guide and gives the business a link from a site that shows what it builds. The credit should fit the site's mountain and trail map theme, not read like an ad.

## What Changes

- Add a credit row to the shared footer on every page, below the footer nav: "Built at 5,280 ft by Elevation Code Works".
  - "Elevation Code Works" links to `https://elevationcode.works`.
  - A small Denver city flag sits above the line: a gold sun in a blue sky over red, snow-capped mountains. Denver, where the owner and the business are based, sits at 5,280 ft, so the flag and the line say the same thing.
- The link opens in a new tab, like the site's other outside links. Unlike them, it keeps the referrer, so the business's analytics can see visits that came from the guide. The site's referrer policy only sends the site's origin, never the page path.
- Screen readers hear that the link opens in a new tab. The link's accessible name still contains its visible text.
- On hover or keyboard focus, the link gets the footer nav's gold underline and the flag rises slightly. Visitors who prefer reduced motion see no movement.

## Capabilities

### New Capabilities

- `site-footer`: The shared footer that every page renders, starting with the site credit: its wording, its link and how the link behaves, its mark, and its accessibility.

### Modified Capabilities

_None._ The footer nav links stay as `about-page` and `feedback-form` define them.

## Impact

- **Code**:
  - `src/layouts/Base.astro`: the credit row after the footer nav
  - `src/styles/site.css`: credit styles in the footer section
  - new `src/components/DenverFlag.astro`: the flag as a small inline SVG (see design.md)
- **Pages**: every page that uses `Base`, including the resort pages `add-resort-pages` will add. No page metadata, headings, structured data or URLs change.
- **Performance**: text and a small inline SVG (four shapes) only. No new image, font, script or request.
- **Security**: the CSP needs no change. The link is a plain navigation to another site.
- **Out of scope**:
  - adding Elevation Code Works to the About page's `Person` structured data
  - linking the About page intro to the business
  - UTM parameters on the link
  - a logo or wordmark for Elevation Code Works
