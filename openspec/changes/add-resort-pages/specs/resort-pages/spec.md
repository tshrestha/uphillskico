# Spec Delta

## Purpose

Gives every resort in the guide its own page with that resort's uphill policy, so each resort can be found, linked and shared on its own. The page shows only data from the resort's official sources and points back to the official policy.

## ADDED Requirements

### Requirement: One page per resort
The site SHALL serve one page for each resort entry in the resort data, at `/resorts/<slug>.html`. The slug is the resort name lowercased, with each run of non-alphanumeric characters replaced by a single hyphen and leading or trailing hyphens trimmed. That's the same slug used in the home page ticket ids (`resort-<slug>`).

#### Scenario: Resort page URL
- **WHEN** the resort data contains a resort named "Winter Park"
- **THEN** its page is served at `/resorts/winter-park.html` with HTTP 200 and no redirect

#### Scenario: Pages follow the data
- **WHEN** a resort entry is added to or removed from the resort data and the site is rebuilt
- **THEN** a page for that resort is added or removed accordingly, and the number of resort pages equals the number of resort entries

#### Scenario: Slug collision
- **WHEN** two resort entries produce the same slug
- **THEN** the build fails and names both entries

### Requirement: Resort page shows only the resort's source data
A resort page SHALL show that resort's name, rank, pass, official website, operational-hours access, season label, schedule, cost, note (when present) and trail map (when present). It SHALL show no other resort facts or descriptive text.

#### Scenario: Page content matches the data
- **WHEN** a resort page is read without running scripts
- **THEN** every resort fact on it is the value from that resort's entry in the resort data

#### Scenario: Missing field
- **WHEN** a resort entry has no schedule or no cost
- **THEN** the page shows that field as unavailable, the same way the home page ticket does, and doesn't fill it with other content

#### Scenario: Stale season on a resort page
- **WHEN** the resort's season is earlier than the current guide season
- **THEN** the resort page shows "Last confirmed" followed by that season, as the ticket does

### Requirement: Resort page links to its official source
Each resort page SHALL prominently link to the resort's official uphill policy page, opening in a new tab. It SHALL identify that page as the authoritative source for the policy.

#### Scenario: Official policy link present
- **WHEN** a resort entry has an uphill policy link
- **THEN** the resort page links to it and labels it as the official uphill policy

### Requirement: Resort page offers the resort's trail map
When the resort has a trail map, its resort page SHALL show a thumbnail of it. Activating the thumbnail SHALL open the map the same way as the home page ticket: in the zoomable viewer for a single map, or on the resort's trail map page for a resort with several maps.

#### Scenario: Single trail map
- **WHEN** a resort has a single trail map image
- **THEN** activating it on the resort page opens the map in the zoomable viewer

#### Scenario: Multiple trail maps
- **WHEN** a resort's trail map is a trail map page, such as Aspen Snowmass
- **THEN** the resort page links to that trail map page

### Requirement: Resort pages are connected to the rest of the site
Each home page ticket SHALL link to its resort's page, and its existing policy and trail map actions SHALL keep working. Each resort page SHALL link back to the lineup at that resort's ticket. Each resort trail map page SHALL link to its resort's page.

#### Scenario: Ticket to resort page
- **WHEN** a visitor activates a resort's name on its home page ticket
- **THEN** the browser navigates to that resort's page

#### Scenario: Ticket actions unchanged
- **WHEN** a visitor activates a ticket's uphill policy or trail map action
- **THEN** it behaves as before: the official policy page opens in a new tab, or the trail map opens

#### Scenario: Back to the lineup
- **WHEN** a visitor activates the lineup link on a resort page
- **THEN** the browser navigates to the home page at that resort's ticket

#### Scenario: Trail map page to resort page
- **WHEN** a visitor is on `/trailmaps/aspen.html`
- **THEN** the page links to `/resorts/aspen-snowmass.html`
