# hero-map Specification

## Purpose

Defines the home page's interactive topographic map of Colorado's resorts: what it shows, where resort locations come from, how visitors preview, select and jump to resorts by pointer, touch and keyboard, and how it behaves without JavaScript, without WebGL2 or with reduced motion.

## Requirements

### Requirement: Map shows Colorado's real mountain terrain
The home page hero SHALL show a 3D topographic map built from public elevation data and shaded with contour lines. It SHALL cover Colorado's mountains around the resorts and the Front Range cities of Denver, Boulder and Colorado Springs. It SHALL be viewed from the east, so south is on the left and north is on the right.

#### Scenario: Hero on load
- **WHEN** the home page loads in a browser with WebGL2
- **THEN** the hero shows the terrain in 3D with contour lines, viewed from the east, with south on the left and north on the right

#### Scenario: Map extent
- **WHEN** the map's edges are compared with the resort and city locations
- **THEN** every resort and city stands on fully drawn terrain, clear of the map's faded edge

### Requirement: The map blends into the page
The map SHALL span the hero's full width and sit at its foot, with no hard edge. Its terrain SHALL run off the screen's sides, fade into the sky at its far edge, and fade into the page at the hero's foot, in the whole-map view and when zoomed in.

#### Scenario: Whole map in view
- **WHEN** the home page shows the whole map, on desktop or a phone
- **THEN** the terrain spans the full width and reaches the bottom of the hero
- **AND** its far edge fades into the sky, with no outline, wall or cut visible

#### Scenario: Zoomed in
- **WHEN** a resort is framed and the terrain fills the map's area
- **THEN** the terrain still runs off the sides and fades into the page at the hero's foot, instead of stopping at a straight edge

#### Scenario: Into the page
- **WHEN** a visitor scrolls past the hero
- **THEN** the hero's sky fades into the page's background colour, with no visible line between them

### Requirement: A compass shows the map's orientation
The map SHALL show a compass marking north (to the right) and west (into the map), drawn flat on the ground as the camera sees it. It SHALL be in the served HTML, SHALL NOT be interactive, and SHALL NOT cover the title, the pins or the flag card in the whole-map view, on desktop or a phone.

#### Scenario: Desktop
- **WHEN** the home page shows the whole map on a wide screen
- **THEN** a compass sits in the map's lower-left corner, with N pointing right

#### Scenario: Phone
- **WHEN** the home page shows the whole map on a narrow screen
- **THEN** the compass sits in the map's lower-left corner, clear of the pins and city labels

#### Scenario: Without JavaScript
- **WHEN** the home page is loaded with JavaScript disabled
- **THEN** the compass shows with the poster

### Requirement: Cities are labelled for orientation
The map SHALL label Denver, Boulder and Colorado Springs at their real locations, each recorded with its USGS GNIS identifier. City labels SHALL NOT be previewed or selected, SHALL NOT be tab stops, SHALL follow the camera like the pins, and SHALL NOT overlap one another in the whole-map view.

#### Scenario: Whole map in view
- **WHEN** the home page shows the whole map, on desktop or a phone
- **THEN** Denver, Boulder and Colorado Springs are labelled where they stand, and no label overlaps another or runs off the screen

#### Scenario: Zoomed in
- **WHEN** a resort is framed and a city lies outside the framed view
- **THEN** that city's label isn't shown

#### Scenario: Not interactive
- **WHEN** a visitor hovers over, taps or tabs through the map
- **THEN** no city label is previewed, selected or focused

### Requirement: One pin per resort at its real location
The map SHALL show exactly one pin per resort entry, standing at that resort's recorded location. A pin's height SHALL show the resort's uphill rank: the better the rank, the taller the pin.

#### Scenario: Pins match the resort data
- **WHEN** the map is shown
- **THEN** it has one pin for each resort entry and no others, each at its resort's recorded location

#### Scenario: Taller means better access
- **WHEN** one resort ranks better than another
- **THEN** its pin is taller

#### Scenario: Unranked resort
- **WHEN** a resort entry has no rank
- **THEN** its pin is no taller than the lowest-ranked resort's pin

### Requirement: Resort locations are sourced
Each resort's location SHALL be recorded apart from its policy data, as a latitude, a longitude and the identifier of the public record it came from: an OpenStreetMap ski area, or a USGS GNIS feature when OpenStreetMap has none. Locations SHALL NOT be added to the resort policy data.

#### Scenario: Checking a location
- **WHEN** a resort's location entry is read
- **THEN** it names its source and the identifier of the record it came from
- **AND** that record is the same resort, and the coordinates come from it

#### Scenario: Policy data unchanged
- **WHEN** resort locations are added or edited
- **THEN** the resort policy data gains no fields and no values change

### Requirement: Locations and resorts stay in step
The build SHALL fail when a resort entry has no location, or when a location belongs to no resort entry, and SHALL name each one.

#### Scenario: Resort added without a location
- **WHEN** a resort entry is added without a location and the site is built
- **THEN** the build fails and names that resort

#### Scenario: Location left behind
- **WHEN** a resort entry is removed but its location is kept, and the site is built
- **THEN** the build fails and names that location

### Requirement: The map opens on the whole range
On load, the map SHALL show all of its terrain and every pin. Once it has settled, the flag card SHALL show the top-ranked resort that matches the current filters.

#### Scenario: First view
- **WHEN** the home page has loaded and the visitor hasn't interacted with the map
- **THEN** the whole map is in view
- **AND** the flag card shows the top-ranked resort that matches the current filters

### Requirement: Hovering previews a resort
With a fine pointer, moving over the map SHALL preview the pin nearest the pointer on screen: the pin lifts, and the flag card shows the resort's rank, name, pass and whether uphill is allowed during lift operations. Hovering SHALL NOT move the camera.

#### Scenario: Hover over a pin
- **WHEN** a mouse visitor moves the pointer over a pin
- **THEN** that pin lifts and the flag card shows its resort
- **AND** the camera doesn't move

#### Scenario: Pointer between two pins
- **WHEN** the pointer is between two pins
- **THEN** the pin nearer to the pointer on screen is previewed

#### Scenario: Flag card near the title
- **WHEN** a resort near the top of the map is previewed, on desktop or a phone
- **THEN** its flag card hangs below the pin instead of covering the title

#### Scenario: Flag card above every pin
- **WHEN** a resort is previewed and its flag card overlaps other pins
- **THEN** the flag card is drawn above every pin

### Requirement: Selecting a resort frames it
Clicking or tapping a pin, or selecting a resort with the keyboard, SHALL select that resort: the camera glides to frame it and its neighbouring resorts, and the flag card shows it. Selecting SHALL NOT scroll the page.

#### Scenario: Clicking a pin
- **WHEN** a visitor clicks a pin while the whole map is in view
- **THEN** the camera glides in to frame that resort, and the flag card shows it
- **AND** the page doesn't scroll

#### Scenario: Crowded resorts come apart
- **WHEN** Arapahoe Basin is selected
- **THEN** the pins for Arapahoe Basin, Loveland and Keystone are each separately visible
- **AND** each of them can be previewed and selected

#### Scenario: Choosing another resort while zoomed in
- **WHEN** a visitor clicks a different pin while a resort is framed
- **THEN** the camera glides from the current resort to frame the new one

### Requirement: The flag card jumps to the resort's ticket
Activating the flag card SHALL scroll to the ticket of the resort it shows and move focus to that ticket. Clicking or tapping the pin of the resort that is already selected SHALL do the same.

#### Scenario: Following the flag
- **WHEN** a visitor activates the flag card
- **THEN** the page scrolls to that resort's ticket and focus moves to it

#### Scenario: Second click on a selected pin
- **WHEN** a visitor clicks or taps the pin of the resort that's already selected
- **THEN** the page scrolls to that resort's ticket and focus moves to it

### Requirement: Zooming back out
While a resort is framed, Esc, a visible "Zoom out" control, or a click or tap on the map away from every pin SHALL glide the camera back to the whole map. The flag card SHALL keep showing the same resort. The "Zoom out" control SHALL be shown only while a resort is framed.

#### Scenario: Zoom out control
- **WHEN** a resort is framed and the visitor activates "Zoom out"
- **THEN** the camera glides back to the whole map, and the flag card still shows that resort
- **AND** the "Zoom out" control is no longer shown

#### Scenario: Esc
- **WHEN** a resort is framed, the map has focus and the visitor presses Esc
- **THEN** the camera glides back to the whole map

#### Scenario: Tapping open terrain
- **WHEN** a resort is framed and a visitor taps the map away from every pin
- **THEN** the camera glides back to the whole map

#### Scenario: Whole map in view
- **WHEN** no resort is framed
- **THEN** the "Zoom out" control isn't shown

### Requirement: The map is operable from the keyboard
The map SHALL be a single focusable slider over the matching resorts, ordered south to north. Arrow keys SHALL select the previous or next resort, and Home and End the first and last. Enter or Space SHALL select the flag card's resort, or jump to its ticket when it's already selected. The value SHALL be announced as the resort's name, rank, pass and lift-ops access.

#### Scenario: Stepping with the arrow keys
- **WHEN** the map has focus and the visitor presses the right arrow key
- **THEN** the next resort to the north is selected and the camera glides to frame it
- **AND** a screen reader announces its name, rank, pass and lift-ops access
- **AND** focus stays on the map

#### Scenario: Enter with the whole map in view
- **WHEN** the map has focus, no resort is framed and the visitor presses Enter
- **THEN** the resort on the flag card is selected and framed

#### Scenario: Enter on a selected resort
- **WHEN** a resort is selected and the visitor presses Enter
- **THEN** the page scrolls to that resort's ticket and focus moves to it

#### Scenario: One tab stop
- **WHEN** a keyboard visitor tabs through the home page with scripts running
- **THEN** the map is a single tab stop, and its markers aren't separate tab stops

### Requirement: The map follows the lineup filters
While lineup filters are active, pins for resorts that don't match SHALL be dimmed and SHALL NOT be previewed or selected, by pointer or keyboard. If the selected resort stops matching, the camera SHALL glide back to the whole map and the flag card SHALL show the top-ranked matching resort. If nothing matches, no flag card SHALL show.

#### Scenario: Filtering to one pass
- **WHEN** a visitor picks the Epic pass filter
- **THEN** only Epic resorts' pins stay at full strength
- **AND** the arrow keys step only through Epic resorts

#### Scenario: Selected resort filtered out
- **WHEN** Winter Park is framed and the visitor picks the Epic pass filter
- **THEN** the camera glides back to the whole map
- **AND** the flag card shows the top-ranked Epic resort

#### Scenario: Nothing matches
- **WHEN** the filters match no resorts
- **THEN** every pin is dimmed and no flag card shows

#### Scenario: Filters cleared
- **WHEN** the visitor resets the filters
- **THEN** every pin returns to full strength

### Requirement: The map never captures page scrolling
Wheel and trackpad scrolling, and vertical touch drags, over the map SHALL scroll the page as they do anywhere else. A horizontal touch drag SHALL preview resorts in turn without moving the camera. The map SHALL NOT offer free rotation or zoom gestures.

#### Scenario: Wheel over the map
- **WHEN** a visitor scrolls the mouse wheel with the pointer over the map
- **THEN** the page scrolls and the camera doesn't zoom

#### Scenario: Swiping up on a phone
- **WHEN** a touch visitor swipes up over the map
- **THEN** the page scrolls

#### Scenario: Dragging sideways on a phone
- **WHEN** a touch visitor drags sideways across the map
- **THEN** the flag card previews each resort the finger passes
- **AND** the camera doesn't move

### Requirement: The map is readable without JavaScript
The served HTML SHALL contain a still image of the map's opening view and one marker per resort, placed where its pin stands in that view. Each marker SHALL link to its resort's ticket and be named with the resort's name. Visitors SHALL see the still image until the 3D view is ready.

#### Scenario: Scripts disabled
- **WHEN** the home page is loaded with JavaScript disabled
- **THEN** the hero shows the map image with one marker per resort
- **AND** each marker links to that resort's ticket

#### Scenario: 3D view takes over
- **WHEN** the 3D view finishes loading
- **THEN** it replaces the still image without the terrain or the markers jumping
- **AND** the home page's CLS stays within the `page-performance` budget

### Requirement: The map works without WebGL2
When the browser can't show the 3D view, the still image and markers SHALL stay, and previewing, selecting, keyboard stepping and jumping to tickets SHALL still work. The camera SHALL NOT move, and the "Zoom out" control SHALL NOT be shown.

#### Scenario: No WebGL2
- **WHEN** the home page loads in a browser without WebGL2
- **THEN** the hero shows the still map with its markers
- **AND** selecting a resort shows its flag card without any camera movement
- **AND** the flag card still jumps to the resort's ticket

### Requirement: The map respects reduced motion
When the visitor prefers reduced motion, camera changes SHALL happen at once, without gliding. The map SHALL NOT drift or animate by itself.

#### Scenario: Selecting with reduced motion
- **WHEN** a visitor who prefers reduced motion selects a resort
- **THEN** the camera cuts straight to the framed view

#### Scenario: Idle with reduced motion
- **WHEN** a visitor who prefers reduced motion leaves the map alone
- **THEN** nothing on the map moves

### Requirement: The map does no work while out of sight
The 3D view SHALL load only after the page has loaded and while the hero is on screen. It SHALL NOT draw frames while the hero is off screen or the tab is hidden.

#### Scenario: Opening the page further down
- **WHEN** the home page is opened at `/#resorts` and the visitor never scrolls up to the hero
- **THEN** the 3D view isn't loaded

#### Scenario: Hidden tab
- **WHEN** the visitor switches to another tab
- **THEN** the map draws no frames until the tab is visible again

### Requirement: Map data is credited
The home page's footer note SHALL credit the map's data sources in the served HTML: USGS 3DEP for elevation, and "© OpenStreetMap contributors" and USGS GNIS for resort and city locations. "OpenStreetMap contributors" SHALL link to the OpenStreetMap copyright page, opening in a new tab like the site's other outside links.

#### Scenario: Scripts disabled
- **WHEN** the home page is loaded with JavaScript disabled
- **THEN** its footer note shows the map data credit

#### Scenario: Following the OpenStreetMap credit
- **WHEN** a visitor activates "OpenStreetMap contributors"
- **THEN** `https://www.openstreetmap.org/copyright` opens in a new tab

#### Scenario: Contrast
- **WHEN** the Lighthouse accessibility audit runs on the home page in either theme
- **THEN** the `color-contrast` audit passes for the credit
