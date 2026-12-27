# Proposal

## Why

Every resort now has its own page, but the home page map doesn't link to it. Someone who finds a resort on the map can only jump to its ticket in the lineup, then has to notice that the ticket's name is a link. A direct link on the map's flag card makes the resort pages easy to reach from the first thing visitors see.

## What Changes

- The map's flag card gains a second link, labelled "Details", that opens the page of the resort it shows.
- The rest of the card still jumps to the resort's ticket. Pins, arrow keys, Enter and "Zoom out" don't change.
- On wide screens the link sits at the card's right end. On phones it's a second row, because the card already fills nearly the whole width of a small phone.
- "Details" is an ordinary link: it opens in the same tab, and can be opened in a new tab or copied.
- The map stays a single tab stop. Keyboard visitors press Enter to reach the ticket, whose name already links to the resort page.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `hero-map`: The flag card also links to the resort's page. The requirement that the card jumps to the ticket now excludes that link.

## Impact

- **Code**:
  - `src/pages/index.astro`: the flag card's markup, and each pin's resort page path
  - `src/hero.js`: keeps the link in step with the card, and keeps the taller card inside the map
  - `src/styles/home.css`: the card's two parts, in both layouts
- **Pages**: only the home page. No URLs, metadata, structured data or posters change.
- **Performance**: no new request, image or script.
- **Depends on**: the resort pages from `add-resort-pages`, which are already live.
- **Out of scope**:
  - changing what pins, a second click on a pin, or Enter do
  - linking pins to resort pages when JavaScript is off; they keep linking to the tickets, whose names link to the resort pages
  - changing the hint text below the map
