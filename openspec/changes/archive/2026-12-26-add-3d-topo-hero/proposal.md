# Proposal

## Why

The home page hero draws each resort as a stylised mountain whose height is its uphill rank, evenly spaced in rough west-to-east order. It looks like Colorado but isn't a map: visitors can't see where the resorts actually are, or that half of them crowd along the I-70 corridor. An interactive 3D topographic map of Colorado's real mountains, with each resort pinned where it really is, keeps the hero's "taller means better uphill access" reading and adds the real geography. Contour lines also tie the home page to the topo theme the trail map pages already use.

## What Changes

- Replace the hero's SVG mountain range with an interactive 3D topographic map of Colorado's mountains, drawn with WebGL from real elevation data (USGS 3DEP) and shaded with contour lines.
  - The map covers the mountains and the Front Range cities of Denver, Boulder and Colorado Springs, which are labelled for orientation. City locations come from USGS GNIS.
  - The map spans the hero's full width and sits at its foot. Its terrain runs off the screen's sides, fades into the sky at the far horizon, and fades into the page below.
  - A compass shows the orientation: north to the right, west into the map.
  - The camera sits in the east looking west, so south to north runs left to right across the hero. Like the heights, north–south is stretched (1.6×), so the resorts spread across the screen.
- Each resort is a pin at its real location. The pin's height shows its uphill rank, so taller still means better access.
- Add resort locations as a separate data file, `src/data/resort-locations.json`, keyed by resort slug. Each entry has a latitude, a longitude and the ID of its public source: an OpenStreetMap ski area, or a USGS GNIS feature where OpenStreetMap has none.
  - `resorts.json` doesn't change and keeps its rule that every fact comes from the resort's official source.
  - A build check fails if a resort has no location or a location has no resort.
- The map is interactive:
  - Hovering a pin previews it: the pin lifts and the flag card shows its rank, name, pass and access.
  - Clicking or tapping a pin, pressing Enter or using the arrow keys selects a resort, and the camera glides in to frame it and its neighbours.
  - The flag card then jumps to the resort's ticket, as the range's flag does today.
  - Esc, a "Zoom out" control or tapping open terrain glides back to the whole map.
  - Arrow keys step through resorts in screen order, south to north.
  - There's no free orbit and no wheel or pinch zoom, and the map never captures vertical page scrolling.
- Lineup filters dim the pins that don't match, as they dim peaks today.
- The map degrades in steps:
  - **Before the 3D view loads, and without JavaScript:** a static poster of the same view, plus one marker per resort, in the served HTML.
  - **Without WebGL2:** the poster and markers stay usable (flag, keyboard, jump), but the camera doesn't move.
  - **With reduced motion:** the camera cuts instead of gliding, and nothing drifts.
- Credit the map data in the home page's footer note: USGS 3DEP for elevation, and "© OpenStreetMap contributors" and USGS GNIS for resort and city locations.
- Rewrite the intro hint ("Each peak above is a resort… west to east…") to describe the map.
- Remove, as part of the redesign:
  - the 3D skier (`src/skier3d.js`), its skin track and descent, and the summit spindrift tied to them
  - the far-range silhouettes
  - the ridge generator (`generateRidge`, `WEST_TO_EAST` and the skin-track builder in `src/shared.js`)

  The sky, the snowfall and the headlamp stay.

## Capabilities

### New Capabilities

- `hero-map`: The home page's interactive topographic map of the resorts. It covers what the map shows (including the city labels and how it blends into the page), where resort and city locations come from, how visitors preview, select and jump to resorts by pointer, touch and keyboard, how it reacts to the lineup filters, how it behaves without JavaScript, without WebGL2 or with reduced motion, and how its data is credited.

### Modified Capabilities

- `site-rendering`: The home page's prerendered content has a topographic map with one marker per resort instead of a mountain range with one peak per resort. The list of client-side enhancements swaps the range jump and the 3D skier for the hero map, and the filtering scenario refers to map markers.
- `accessibility`: The "Ridge flag on the home page" scenario now describes the hero map's flag, with the same accessible-name rule. A new scenario covers the map's "Zoom out" control.

## Impact

- **Code**:
  - `src/pages/index.astro`: hero markup, intro hint, footer note credit
  - `src/hero.js`: the range and skier code is replaced by the map controller (markers, flag, selection, keyboard, filters). Snowfall and atmosphere stay.
  - new `src/terrain3d.js`: the WebGL2 terrain renderer, loaded on demand
  - `src/shared.js`: the ridge and skin-track generators are removed
  - `src/skier3d.js`: removed
  - `src/styles/home.css`: hero styles
  - `src/home.js`: unchanged apart from wiring. `setVisible()` keeps its contract.
- **Data and assets**:
  - new `src/data/resort-locations.json`
  - new committed heightmap image, about 100 KB at 320 px wide as 16-bit lossless WebP
  - new `src/data/map-places.json`: the three labelled cities, with their GNIS IDs
  - new committed poster image of the map
  - new scripts that regenerate them: terrain from USGS 3DEP, locations from OpenStreetMap and GNIS, poster from headless Chrome. They run by hand when the data or camera changes, so the build stays offline.
- **Dependencies**: none added. The renderer is plain WebGL2, and the scripts use the existing `sharp` and `chrome-launcher` dev dependencies.
- **Performance**: the poster is what paints first. The 3D module and heightmap load only once the hero is in view and the browser is idle. The home page must still meet every `page-performance` budget. The inline HTML gets smaller, because the generated ridge SVG goes away.
- **Security**: the CSP doesn't change. Every asset is served from the site, and nothing is requested from USGS or OpenStreetMap at runtime.
- **Other changes**: `add-resort-pages` modifies a different `site-rendering` requirement ("Public page URLs are stable"), so the two can be archived in either order. Its decision that the range jump still scrolls to the ticket holds for the map's flag.
- **Out of scope**:
  - free orbit, tilt or zoom controls
  - towns, roads, rivers or other place labels, beyond the three Front Range cities
  - showing elevations or distances
  - device-orientation tilt on phones
  - linking pins to resort pages, which can follow `add-resort-pages`
  - any change to the ranking or to `resorts.json`
