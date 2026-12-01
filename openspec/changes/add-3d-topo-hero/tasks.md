# Tasks

## 1. Baseline and spikes

- [x] 1.1 Save a baseline build: run `npm run build`, then copy `dist/` to `.baseline/dist`. Verify the snapshot contains `index.html` with the ridge SVG.
- [x] 1.2 Spike the heightmap encoding (design D1, risk "8-bit heights"). In a scratch directory, not committed:
  - build 8-bit and 16-bit (R/G) heightmaps of the crop at 256 px wide
  - draw both with a throwaway WebGL2 contour shader at 200 m and 100 m intervals
  - compare South Park and the San Luis Valley

  Verify: design.md D1 records the chosen encoding and the reason, with before and after screenshots attached to the PR.
- [x] 1.3 Spike the poster capture (design D8). Launch headless Chrome through `chrome-launcher` with `--use-angle=swiftshader --enable-unsafe-swiftshader`, open a page that draws a WebGL2 triangle, and save a screenshot over the DevTools protocol. Verify the PNG shows the triangle. If no WebGL2 context is available, record the fallback (dev-only capture button) in design.md D8 before group 7.

## 2. Terrain data

- [x] 2.1 Write `scripts/generate-terrain.js` per design D1 and add a `terrain` npm script. It needs a header comment, in the style of `scripts/url-matrix.js`, naming the USGS 3DEP source, the credit and how to re-run it. Run it and commit `src/assets/terrain/heightmap.webp` and `terrain.json`. Verify:
  - the heightmap is in the encoding chosen in 1.2, and is at most 60 KB for 8-bit or 120 KB for 16-bit
  - `terrain.json`'s elevation range is about 1,400–4,300 m
  - a grey preview shows Grand Mesa, the San Juans and the Park Range, with no plains strip along the east edge

## 3. Resort locations

- [x] 3.1 Write `scripts/generate-locations.js` per design D2 and add a `locations` npm script. It uses an explicit name map, a generic user agent, OpenStreetMap area centres rounded to 3 decimals, and Howelsen Hill by its GNIS ID. Its header comment explains the sources and the owner-review rule. Run it and commit `src/data/resort-locations.json`. Verify:
  - there are 24 entries, keyed by the same slugs `slugify()` gives the resorts in `resorts.json`
  - each entry has `lat`, `lng`, `source` (`osm` or `gnis`) and `ref`
  - Aspen Snowmass uses the "Aspen Snowmass" area and Loveland uses "Loveland Basin Ski Area"
  - three refs opened on openstreetmap.org (including `way/460246666`, Winter Park Resort) show the right resort
  - `git diff resorts.json` is empty
- [x] 3.2 Add the build check for "Locations and resorts stay in step" and "Map extent". It throws naming every resort without a location, every location without a resort, and every location within 15 km of a terrain edge. Verify, one at a time and reverting each:
  - deleting a location fails the build and names that resort
  - adding an unknown slug fails the build and names it
  - moving a location to the crop edge fails the build and names it

  Verify the build then passes.

## 4. Camera and prerendered markers

- [x] 4.1 Write `src/map-camera.js` per design D6 and D7: pure functions for world coordinates (with vertical exaggeration), the overview camera for each stage shape, the framed camera for a target, projection to stage percentages, and glide interpolation. Verify with a one-off `node -e` run:
  - all 24 resorts project inside both stage shapes in the overview, below the title band
  - with Arapahoe Basin framed on a 400 px wide narrow stage, A-Basin, Loveland and Keystone are each at least 40 px apart
- [x] 4.2 Sample each resort's base elevation from the heightmap at build time. Verify every value lies within `terrain.json`'s range, and that Howelsen Hill is among the lowest and Arapahoe Basin among the highest.
- [x] 4.3 Replace the ridge in `src/pages/index.astro` with the map stage per design D4:
  - one `<a class="pin">` per resort, ordered south to north, linking to `#resort-<slug>`, with a visually hidden name, the data attributes, `--wx/--wy/--nx/--ny` and the rank-based pole height (design D5)
  - the existing flag card markup
  - remove `.range-far`, the skier canvas and the trail

  Verify `dist/index.html` has 24 `.pin` links in latitude order, each `href` matching a ticket `id`, and no `ridge-svg`, `trail`, `id="skier"` or `range-far`.
- [x] 4.4 Style the stage and pins in `src/styles/home.css`:
  - two stage aspect ratios by breakpoint
  - pole and head by rank tier
  - a dimmed state
  - nearer pins drawn over farther ones
  - the sky and title band above the terrain

  Verify in both themes, at 400 px and on desktop: every pin is inside the stage, none covers the title, Winter Park (#1) has the tallest pole and Purgatory (#24) the shortest, and the page has no horizontal scroll.
- [x] 4.5 Update `scripts/parity-check.js` to compare the hero pin set (slug order, names and `href`s) in place of the ridge SVG markup, and note the change in its header comment. Verify that comparing `dist` with itself reports no differences, and that comparing the baseline reports only the expected ridge-to-pins difference.

## 5. Map controller (the no-WebGL2 experience)

- [x] 5.1 Rewrite the range part of `src/hero.js` as the map controller per design D4 and D10. Selecting moves only the flag at this stage. It covers:
  - slider semantics with `describe()`
  - arrows south to north, Home and End, Enter or Space to select or jump, Esc
  - nearest-pin hover preview
  - click to select, and a second click to jump
  - touch tap and sideways drag, with `touch-action: pan-y`
  - pins with `tabindex="-1"`
  - flag placement and docking on the pin head
  - the `setVisible()` contract
  - the first flag on the top-ranked matching resort

  Verify against `specs/hero-map`:
  - the map is one tab stop
  - arrow keys step south to north
  - the Epic filter dims and skips non-Epic pins
  - filters that match nothing hide the flag, and a reset restores every pin
  - wheel and vertical swipes over the map scroll the page (DevTools touch emulation and a real phone)
  - VoiceOver announces each resort's name, rank, pass and lift-ops access
- [x] 5.2 Remove the skier and ridge code per design D11:
  - `src/skier3d.js`
  - the skier code in `hero.js`
  - the ridge, mountain and skin-track generators, `WEST_TO_EAST` and `RIDGE_*` in `shared.js`, keeping `mulberry32` and `hashString`
  - `peak-texture.png`, `scripts/generate-texture.js` and the `texture` npm script
  - the related CSS
  - the far range in the atmosphere parallax

  Verify:
  - `npm run build` and `npm run lint` pass
  - `grep -rE "skier|generateRidge|WEST_TO_EAST|peak-texture|RIDGE_" src scripts package.json` finds nothing
  - the parity check shows ticket barcodes unchanged
- [x] 5.3 Rewrite the intro hint in `index.astro` to describe the map: each pin is a resort, taller means better uphill access, south to north runs left to right, and how to preview, zoom in and jump. Keep `id="ridge-hint"` or update `aria-describedby` to match. Verify the owner approves the wording, and that the map's accessible description reads it.

## 6. WebGL2 terrain and camera

- [x] 6.1 Write `src/terrain3d.js` per design D3:
  - a WebGL2 grid mesh from the heightmap
  - hillshade lit from the west and an elevation tint
  - `fwidth` contours with index lines, with the interval set by zoom
  - colours from CSS custom properties, refreshed on `themechange`
  - rendering on demand only
  - DPR capped at 2
  - falling back to the poster on context loss

  Verify in desktop Chrome, Safari and Firefox and on a phone:
  - the terrain shows viewed from the east, with south on the left
  - contours are crisp with no moiré in the overview
  - the theme toggle recolours the terrain without a reload
  - forcing context loss through `WEBGL_lose_context` brings back the poster, with the map still usable
- [x] 6.2 Wire up loading per design D9: after `load`, when idle, and once the hero is in view, feature-detect WebGL2, `import()` the renderer and fetch the heightmap. Then render the first frame at the overview framing, fade it in, and only then enable glide and "Zoom out". Verify in the Network panel:
  - the renderer chunk and heightmap are requested only after `load`
  - opening `/#resorts` without scrolling up requests neither
  - with WebGL disabled, the map keeps working on the no-WebGL2 path, with no "Zoom out" control
- [x] 6.3 Add the camera glide and zoom-out per design D6 and D10:
  - selection glides (about 900 ms, with distance moving in log space) and keeps a fixed heading
  - pins reproject during the glide
  - "Zoom out" shows only while a resort is framed
  - Esc, and a tap away from every pin, zoom out
  - overview-only, fine-pointer parallax of ±3°
  - reduced motion cuts instead of gliding

  Verify the `specs/hero-map` scenarios:
  - clicking a pin frames it
  - with Arapahoe Basin framed at 400 px wide, A-Basin, Loveland and Keystone can each be previewed and selected
  - picking Epic while Winter Park is framed glides out and flags the top-ranked Epic resort
  - with reduced motion emulated, the camera cuts and nothing moves when idle
  - the Performance panel shows no frames while the tab is hidden or the hero is scrolled away
- [x] 6.4 Add the night contour glow under the pointer (design D3). Verify in the dark theme that the glow follows the pointer over the hero and isn't drawn once the pointer leaves, and that the hero title's contrast stays at least 4.5:1 with the pointer anywhere over the hero.

## 7. Posters

- [x] 7.1 Write `scripts/capture-poster.js` per design D8 (using the result of 1.3) and add a `poster` npm script. Add the hero capture flag that hides pins, flag and snow. Run it and commit the posters (2 shapes × 2 themes × 3 widths, WebP) and `poster.json`. Verify:
  - every file exists, and each 1× file is at most 60 KB
  - each poster lines up with the live 3D view at the same stage size, checked by overlaying a screenshot
- [x] 7.2 Add the poster `<picture>` to the stage per design D8: sources by breakpoint × `prefers-color-scheme`, explicit width and height, and `fetchpriority="high"`. In `hero.js`, swap to the poster for the saved theme on init and on `themechange`. Verify in the Network panel:
  - each load fetches exactly one poster
  - with the system in dark mode and a saved light theme, the light poster shows after init
  - with JavaScript disabled, the system theme's poster shows with all 24 marker links working
- [x] 7.3 Add the stale-poster build check: compare `poster.json`'s hash with the current camera parameters, crop and palette, and fail with a message telling you to run `npm run poster`. Verify that temporarily changing the camera pitch fails the build with that message, and that reverting it passes.
- [x] 7.4 With CPU and network throttling, watch the 3D view take over from the poster at 400 px and on desktop, in both themes. Verify the terrain and pins don't jump, and that Lighthouse reports CLS ≤ 0.1 for `/`.

## 8. Credits

- [x] 8.1 Add the map data credit to the home page's footer note per "Map data is credited". It credits USGS 3DEP for elevation, and "© OpenStreetMap contributors" and USGS GNIS for resort locations. "OpenStreetMap contributors" links to `https://www.openstreetmap.org/copyright` in a new tab, with the site's usual `rel` and visually hidden "(opens in a new tab)" text. Verify:
  - the credit is in `dist/index.html` with JavaScript disabled
  - the link opens the copyright page in a new tab
  - DevTools' contrast checker shows at least 4.5:1 in both themes

## 9. Integration checks

- [x] 9.1 Run `npm run build` (with its inline-script, location and poster checks) and `npm run lint`, and verify both pass. Run `node scripts/parity-check.js .baseline/dist dist` and verify the only differences are the hero pins, the intro hint and the footer note.
- [x] 9.2 With `npm run preview` and JavaScript disabled, open `/`. Verify the poster and 24 marker links show, each marker jumps to its ticket, and the credit shows.
- [ ] 9.3 With VoiceOver, test the map:
  - tab to it, and verify it's one stop announced as a slider with the hint
  - step with the arrows, and verify each resort is announced
  - press Enter to select, then Enter to jump, and verify focus lands on the ticket
  - verify Esc zooms out
  - verify the flag link's name contains its visible text, and that "Zoom out" is announced by that name
- [ ] 9.4 On the Netlify deploy preview:
  - run `npm run lighthouse -- <preview-url>` and verify every page meets every budget, with `/` at mobile performance ≥ 95, LCP ≤ 2.5 s, CLS ≤ 0.1 and accessibility 100 in both themes
  - run `node scripts/url-matrix.js <preview-url>` and verify it's unchanged
  - use the map fully in Chrome with DevTools open, and verify there are no CSP violations or console errors
- [ ] 9.5 On iOS Safari, Android Chrome, and desktop Chrome, Safari and Firefox, in both themes, verify:
  - taps, sideways drags and vertical scrolling behave as specified
  - glides are smooth, with no long task over 100 ms during a glide on a mid-range phone in the Performance panel
  - the no-WebGL2 path works with hardware acceleration turned off
- [ ] 9.6 Ask the owner to review:
  - every pin's location against its `ref`
  - the open tuning values in design.md: contour interval, vertical exaggeration, palette, pole sizes, glide timing and the east edge of the crop

  Verify they sign off before merging, and record the final values in design.md. Re-run `npm run poster` if any of them changed.

## Workflow follow-up

- Archive this change after merge.
- The `accessibility` delta keeps the scenario name "Ridge flag on the home page", because a MODIFIED block can't drop or rename a scenario. After archiving, consider renaming it to "Hero map flag on the home page" in `openspec/specs/accessibility/spec.md`.
- When `add-resort-pages` lands, consider linking the flag card or pins to the resort pages, as a separate change.

## 10. Owner feedback from the first review

- [x] 10.1 Draw the flag card above every pin: give the pins their own stacking layer under the flag. Verify that hovering each of the 24 pins on desktop leaves the flag card on top at every sampled point across it.
- [x] 10.2 Widen the terrain to take in Denver, Boulder and Colorado Springs (`npm run terrain`). Add the three cities to `scripts/generate-locations.js` as GNIS populated places, writing `src/data/map-places.json`, and label them on the map (prerendered, projected by the 3D view, `aria-hidden`). Extend the build check to cities. Verify:
  - all three labels show in both stage shapes without overlapping
  - moving a city to 8.7 km from the edge fails the build and names it
  - `resort-locations.json` is unchanged
- [x] 10.3 Blend the map into the page: replace the skirt walls with a soft, noisy edge fade in `src/map-style.js`, end the hero's sky in `--bg`, and fade the canvas and poster at the stage's sides and bottom when framed. Verify in screenshots, in both themes and both shapes, that no hard edge shows in the overview or when framed, and that poster and live view still match (mean difference ≤ 4 grey levels).
- [x] 10.4 Make the mountains more perceivable: raise the vertical exaggeration to 8× and re-fit the overview. Verify with `map-camera.js`:
  - every pin head stays below the title band in both shapes
  - A-Basin's neighbours stay at least 40 px apart when framed at 400 px
  - the posters are re-captured and the build passes

## 11. Owner feedback from the second review

- [x] 11.1 Make the blend seamless: fade the terrain's colour into the hero's sky gradient behind it before its opacity, drop the small-scale edge noise, and fade distance haze into the same sky. Verify in screenshots, in both themes on desktop and a phone, that the edges melt into the sky with no pale or dark fringe. Verify poster and live view still match (mean difference ≤ 2 grey levels at the device's own pixel density).
- [x] 11.2 Add a compass (N right, W into the map), flattened to the camera's pitch: in the stage's lower-left on desktop, and below the map beside the docked flag card on phones. Verify it's in the HTML without JavaScript, and covers none of the title, the pins or the flag card in either shape.
- [x] 11.3 Make the mountains more perceptible: 12× exaggeration, a lower and stronger light, and peaks whitening into snow. Verify the camera checks (pin heads below the title band, A-Basin's neighbours ≥ 40 px apart) and the behaviour and camera suites still pass.
- [x] 11.4 Improve contour quality: sample heights per pixel with a cubic B-spline from a float texture, and draw finer lines. Verify in 2× crops that contours are smooth curves with no zig-zag, and that glides hold 60 fps on a GPU at a 2× desktop canvas.

## 12. Owner feedback from the third review

- [x] 12.1 Make the map span the full width and start at the bottom of the hero. Make the stages full width (wide 2.4:1). Frame the overview on the resorts and cities so the terrain runs off the sides and the foot, and widen the terrain crop so its far side also spans the screen. Dock the phone's flag card and compass in the map's foreground. Verify:
  - at 1440 px, 1920 px and a 400 px phone, the terrain spans the width and reaches the hero's foot
  - on the phone, no pin or label overlaps the docked card or the compass
  - the camera checks, the behaviour and camera suites, and the poster overlays (≤ 2.3 grey levels) all pass
- [x] 12.2 Keep the bigger terrain off the main thread: generate the mesh in the vertex shader from the height texture, and make the poster capture remove stale files. Verify the local mobile Lighthouse median for `/` is performance ≥ 95 with TBT under 50 ms, and that glides hold 60 fps on a GPU.

## 13. Owner feedback from the fourth review

- [x] 13.1 Stretch the map north–south so the resorts spread out: add `MAP_VIEW.stretchNS` (1.6×) to the world mapping. Verify that pins span about 12–88% of the desktop width (up from 26–74%), that heads stay below the title band, that nothing overlaps the docked card on a phone, and that the behaviour, camera, hover and drag suites and the poster overlays pass.

## 14. Owner feedback from the fifth review

- [x] 14.1 Make the map bigger on phones: give each stage shape its own vertical exaggeration (18× narrow, 12× wide), make the narrow stage square and lower its camera to 46°. Verify the behaviour and camera suites, the poster overlays (≤ 2.2 grey levels) and a mobile Lighthouse median of performance ≥ 95 with TBT under 50 ms.
- [x] 14.2 Float the flag card above its pin on phones too (no more docking at the map's foot), hanging below the pin near the title band; move the phone compass to the map's lower-left corner; choose city label sides per shape. Verify on 375 px and 400 px phones and at 1440 px that, for every pin, the card never reaches the title, no pin or label is off screen, and the compass covers nothing.

## 15. Owner feedback from the sixth review

- [x] 15.1 Make the hero's foot seamless on phones: extend the terrain east across the plains so the foreground runs past the bottom of a phone's map, and fade the terrain into the page colour in the shader over the hero's last 10%, instead of fading to transparency. Verify in 3× phone crops, in both themes, that no band shows between the map and the page. Verify that posters still match (≤ 2.2 grey levels), glides hold 60 fps on a GPU, and the mobile Lighthouse median for `/` stays at performance ≥ 95 with TBT under 50 ms.
