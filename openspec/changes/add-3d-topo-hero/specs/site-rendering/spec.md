# Spec Delta

## MODIFIED Requirements

### Requirement: Pages are prerendered from source data
The site SHALL serve every page as prebuilt static HTML. That HTML is generated from the resort data and trail map data at build time, and SHALL already contain all of the page's content before any client-side script runs.

#### Scenario: Home page content without JavaScript
- **WHEN** the home page is requested and the response HTML is read without running scripts
- **THEN** it contains one resort ticket per resort entry in the resort data, each showing the resort's name, rank, pass, schedule, cost, note (when present), operational-hours access and season stamp
- **AND** it contains the hero map's still image with one marker per resort, placed from the resort location data, and the resort count and filter option counts computed from the resort data

#### Scenario: Trail map page content without JavaScript
- **WHEN** `/trailmaps.html` or a resort trail map page is requested and the response HTML is read without running scripts
- **THEN** it contains one card per trail map belonging to that page, each with the map's name, rank and a thumbnail image, plus the trail map count

#### Scenario: Data change updates pages on next build
- **WHEN** a resort entry in the resort data is added, removed or edited and the site is rebuilt
- **THEN** every page showing that resort reflects the change, with no manual edits to page files

### Requirement: Client scripts enhance prerendered content
Interactive behaviour SHALL work on top of the prerendered content and SHALL NOT be needed to read it. This covers resort search and filters, autocomplete, the hero map's preview, selection and jump to a ticket, the trail map viewer, trail map search and the theme toggle.

#### Scenario: Filtering the resort lineup
- **WHEN** a visitor picks a pass or access filter, or types a search term, on the home page
- **THEN** only matching tickets stay visible, and the result count, the option counts and the hero map's dimmed pins update to match

#### Scenario: Searching trail maps
- **WHEN** a visitor types a search term on `/trailmaps.html`
- **THEN** only the prerendered map cards whose name matches stay visible, the count updates, and an empty state shows when nothing matches

#### Scenario: Opening a trail map
- **WHEN** a visitor activates a trail map link or card
- **THEN** the full-size trail map opens in the zoomable viewer and can be paged through the maps currently visible

#### Scenario: Scripts unavailable
- **WHEN** a page loads and its scripts fail or are disabled
- **THEN** all resort and trail map content is still visible and every link still points to its target
