# Design

## Context

See proposal.md for why, and `specs/hero-map/spec.md` for the requirements.

- **The card is one link.** In `index.astro`, `<a class="flag-card" id="ridgeFlagLink">` holds the rank, name, details line and a down arrow. `hero.js` fills it in `setActive()`, and cancels its click to call `jump()`.
- **The map is a slider.** `hero.js` gives `#map` `role="slider"` and one tab stop. The pins and the card inside it have `tabindex="-1"`.
- **Pointer handling already skips the card.** The map's pointer and click handlers return early for anything inside `.flag-card`.
- **Placement uses the card's measured size.** `placeFlag()` puts the card above the pin, or below it when it would reach the title band. It shifts the card sideways to keep it 12 px inside the stage. A `--lift` property for vertical shifts exists but is always `0px`.
- **There's no spare width on small phones.** Measured on the live site across all 24 resorts, the card is 249–291 px wide and 45 px tall. The longest is "Indie · Not allowed during lift ops". A 320 px screen has room for 296 px, a 360 px screen for 336 px.

## Goals / Non-Goals

**Goals:**
- Two clearly separate targets in one card, with no accidental taps on the wrong one.
- No change to the map's keyboard or screen reader behaviour.

**Non-Goals:**
- Redesigning the card or changing its text.
- Making the links inside the map reachable by Tab.

## Decisions

### D1. The card becomes a container with two sibling links
`.flag-card` becomes a `<div id="ridgeFlagCard">` that keeps the background, shadow, position and pop animation. Inside it:
- `<a class="flag-jump" id="ridgeFlagLink">`: today's content and behaviour
- `<a class="flag-page" id="ridgeFlagPage">`: "Details", a visually hidden " for <resort>", and a right arrow

Both have `tabindex="-1"`. Because the container keeps the `flag-card` class, the map's early returns cover both links. `placeFlag()` and the pop animation use the container, and only `.flag-jump` cancels its click.
- **Rejected: a link inside the existing link.** That's invalid HTML.
- **Rejected: the whole card opens the resort page.** The owner chose to keep the jump. Enter would also do something different from a click.

### D2. The resort page path comes from the build
Each pin gets `data-page={resortPath(slug)}`, and `setActive()` copies it to the link.
- **Rejected: importing `resortPath` in `hero.js`.** Its module also loads `page-dates.json` and runs the build checks, which would ship to every visitor.
- **Rejected: building the path in `hero.js`.** The URL format would then live in two places.

### D3. A column on wide stages, a row on narrow ones
- **Wide:** "Details" is a column at the card's right end, with a thin divider.
- **Narrow** (the stage's existing narrow breakpoint): "Details" is a full-width second row, 40 px tall, with the divider above it. The card grows from 45 px to about 86 px tall, and no wider.
- **Staying inside the map:** `placeFlag()` already uses the measured height to decide between above and below. On a 320 px screen, a card hanging below a tall pin could run up to about 20 px past the stage's foot. `placeFlag()` sets `--lift` to pull it back inside, as `--shift` does sideways.
- **Clear of "Zoom out":** the taller card hangs below its pin more often on phones, where it ran under the "Zoom out" button. While that button shows and the card would reach it, `--lift` stops the card 8 px above it. On a 320 px screen the card then covers the bottom 14 px of the selected pin.
- **Over the compass:** at 320 px the card can reach the compass, which used to draw on top of it. The compass now sits below the card and above the pins.
- **Rejected: an icon-only link on phones.** It still doesn't fit at 320 px, and an arrow alone doesn't say what it opens.
- **Rejected: shortening the details line on phones.** Whether uphill is allowed is the most useful thing on the card.

### D4. The hint text doesn't change
The hint below the map is also the slider's description, read to keyboard and screen reader visitors. They can't reach "Details" from the map, so mentioning it there would mislead them. The visible label explains itself.

_Update, 2026-12-26: at the owner’s request, the visible hint was removed separately from this change. A shorter, hidden version remains as the slider’s description, and still leaves out "Details" for the same reason._

## Risks / Trade-offs

- **[The taller card covers more pins on phones]** → Sideways dragging and the arrow keys still reach every pin, and tapping open terrain zooms out. The owner reviews it on a phone.
- **[Someone taps the wrong part]** → The two parts have a divider, separate hover styles and a 40 px row on phones.
- **[Screen readers may not expose links inside a slider]** → This is already true of the card's jump link. The ticket's name link is the accessible route, and the spec covers it.
- **[The Lighthouse accessibility score drops]** → The new link uses the same pattern as the existing one, which scores 100. A task checks it.

## Migration Plan

A static deploy, with no data or URL changes. To roll back, revert the commit.
