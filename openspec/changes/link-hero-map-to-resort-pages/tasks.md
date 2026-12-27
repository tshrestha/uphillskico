# Tasks

## 1. Baseline

- [x] 1.1 Run `npm run build` and copy `dist/` to `.baseline/dist`. Verify the snapshot contains `index.html` and 24 pages in `resorts/`.

## 2. Card markup and behaviour

- [x] 2.1 Add `data-page` to each pin in `src/pages/index.astro` per design D2. Verify that `dist/index.html` has 24 pins, each with the path of a file that exists in `dist/`.
- [x] 2.2 Split the flag card into a container and two links per design D1, and update `src/hero.js` to fill, place and animate the container. Verify in `npm run preview`:
  - stepping through all 24 resorts, "Details" always points to the resort on the card, and its accessible name contains "Details" and the resort's name
  - clicking "Details" opens the resort page, and Cmd-click opens it in a new tab without moving the home page
  - clicking the rest of the card, and clicking a selected pin again, still jumps to the ticket and moves focus there
  - Enter on a selected resort still jumps, and the map is still one tab stop
  - after picking the Epic filter, "Details" points to the top-ranked Epic resort

## 3. Layout

- [x] 3.1 Style both layouts in `src/styles/home.css` and keep the card inside the stage with `--lift`, per design D3. Verify at 320, 360, 400, 768 and 1280 px, in both themes, for all 24 resorts, in the whole-map view and when framed:
  - the whole card is inside the map and clear of the hero title
  - "Details" is at least 40 px tall on narrow stages
  - the page has no horizontal scroll
- [x] 3.2 Add hover and focus styles for each part. Verify that hovering one part doesn't highlight the other, that text contrast is at least 4.5:1 in both themes, and that nothing moves with reduced motion emulated.

## 4. Integration checks

- [x] 4.1 Run `npm run build` and `npm run lint`, and verify both pass without a stale-poster error. Run `node scripts/parity-check.js .baseline/dist dist` and verify it reports no differences.
- [x] 4.2 With `npm run preview`, check the map with JavaScript disabled and with WebGL2 turned off. Verify that without JavaScript the pins still link to their tickets and no card shows, and that without WebGL2 "Details" works.
- [x] 4.3 Run `npm run lighthouse -- <origin>` against a deploy. Verify `/` meets every budget, including accessibility 100 and CLS ≤ 0.1 on mobile and desktop.
  - Local check on 2026-12-26: accessibility 100 on both, CLS at most 0.05, and mobile performance 98 for both the old and new builds. On production the same day (three runs each): performance 100 on mobile and 99–100 on desktop, accessibility 100, CLS at most 0.01.
- [x] 4.4 Ask the owner to review the card on a phone and on desktop, in both themes. Verify they sign off.
  - The owner approved the card on 2026-12-26.

## Workflow follow-up

- Archive this change after it's live and reviewed.
