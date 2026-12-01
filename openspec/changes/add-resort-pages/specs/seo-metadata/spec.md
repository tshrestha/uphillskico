# Spec Delta

## ADDED Requirements

### Requirement: Resort page title and description come from its data
Each resort page's title and meta description SHALL name the resort and be built only from that resort's data. The title SHALL state the current guide season only when the resort's policy season is the current season.

#### Scenario: Current-season resort
- **WHEN** a resort's season equals the current guide season
- **THEN** its page title names the resort, its uphill policy and the current season

#### Scenario: Stale-season resort
- **WHEN** a resort's season is earlier than the current guide season, or missing
- **THEN** its page title names the resort and its uphill policy, and doesn't claim the current season

#### Scenario: Description built from the resort's facts
- **WHEN** a resort page is built
- **THEN** its meta description contains only facts from that resort's entry, such as its schedule or cost, and no other resort's data

### Requirement: Resort pages publish structured data
Each resort page SHALL publish valid JSON-LD that describes:
- the resort as a ski resort, with its name, the resort page URL, its official website as an equivalent identity, and Colorado, US as its region
- a breadcrumb trail from the home page to the resort page

It SHALL NOT include properties that aren't in the resort data.

#### Scenario: Resort structured data parses
- **WHEN** a resort page's JSON-LD blocks are parsed
- **THEN** they are valid JSON describing a `SkiResort` and a `BreadcrumbList` for that resort

#### Scenario: No invented properties
- **WHEN** a resort page's `SkiResort` JSON-LD is compared with the resort's entry in the resort data
- **THEN** every property value is taken from that entry, from the resort page URL, or from the guide's fixed Colorado, US region

## MODIFIED Requirements

### Requirement: Home page publishes structured data
The home page SHALL publish valid JSON-LD that describes:
- the website
- an ordered list of the top three resorts by uphill rank, taken from the resort data, where each item identifies the resort by its on-site resort page URL
- the frequently asked questions shown on the site

#### Scenario: Structured data parses
- **WHEN** the home page's JSON-LD blocks are parsed
- **THEN** each is valid JSON describing a `WebSite`, an `ItemList` and a `FAQPage`

#### Scenario: Ranked list follows the data
- **WHEN** the ranks in the resort data change and the site is rebuilt
- **THEN** the `ItemList` lists the three resorts ranked 1–3, in rank order, with `numberOfItems` matching the number of entries

#### Scenario: Ranked list points to resort pages
- **WHEN** the home page `ItemList` is parsed
- **THEN** each item's URL is that resort's `/resorts/<slug>.html` page on `https://uphillskico.com`
