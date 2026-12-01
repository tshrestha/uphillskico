# site-footer Specification

## Purpose

Defines the shared footer every public page renders, beginning with the site credit that names who built the guide and links to their software business.

## Requirements

### Requirement: Every page shows the site credit
Every public page's footer SHALL show the line "Built at 5,280 ft by Elevation Code Works", below the footer nav, beneath a small Denver city flag. The credit SHALL be in the served HTML, without running scripts, and SHALL appear whether or not the page adds its own footer note.

#### Scenario: Any public page
- **WHEN** a visitor scrolls to the footer of `/`, `/trailmaps.html`, a resort trail map page, `/about.html` or `/feedback.html`
- **THEN** the footer shows "Built at 5,280 ft by Elevation Code Works" below the footer nav
- **AND** a small Denver city flag sits above the line

#### Scenario: Scripts disabled
- **WHEN** a page is loaded with JavaScript disabled
- **THEN** the credit and its link are present and work

#### Scenario: Page with its own footer note
- **WHEN** a trail map page shows its "Trail maps are property of…" note in the footer
- **THEN** the credit still appears, after the footer nav

#### Scenario: Page added later
- **WHEN** a new page renders through the shared site layout, such as a resort page
- **THEN** its footer shows the credit with no page-specific work

### Requirement: The credit links to Elevation Code Works
The words "Elevation Code Works" in the credit SHALL be a link to `https://elevationcode.works`. The rest of the line SHALL be plain text.

#### Scenario: Following the credit link
- **WHEN** a visitor activates the "Elevation Code Works" link
- **THEN** the browser navigates to `https://elevationcode.works`

#### Scenario: Plain text around the link
- **WHEN** a visitor clicks "Built at 5,280 ft by"
- **THEN** nothing happens, because only the business name is a link

### Requirement: The credit link opens in a new tab and keeps the referrer
The credit link SHALL open in a new tab, and the opened page SHALL NOT have access to the guide's window. The link SHALL NOT suppress the referrer, so the business's site receives the guide's origin under the site's `strict-origin-when-cross-origin` policy, and never the page path.

#### Scenario: Opening the link
- **WHEN** a visitor activates the credit link on `/trailmaps/aspen.html`
- **THEN** `https://elevationcode.works` opens in a new tab and the guide stays open in the original tab
- **AND** the new page's `window.opener` is `null`

#### Scenario: Referrer received by the business site
- **WHEN** a visitor follows the credit link from `/trailmaps/aspen.html`
- **THEN** the request to `https://elevationcode.works` carries the guide's origin as its referrer
- **AND** the referrer does not include `/trailmaps/aspen.html`

### Requirement: The credit link is accessible
The credit link's accessible name SHALL contain the visible text "Elevation Code Works" and SHALL say that the link opens in a new tab. The flag SHALL be hidden from assistive technology. The credit's text SHALL meet WCAG AA contrast against the footer background in the light and dark themes.

#### Scenario: Screen reader
- **WHEN** a screen reader user moves to the credit link
- **THEN** it is announced as "Elevation Code Works" and says it opens in a new tab
- **AND** the flag is not announced

#### Scenario: Automated audit
- **WHEN** the Lighthouse accessibility audit runs on any public page, in either theme
- **THEN** the `label-content-name-mismatch` and `color-contrast` audits pass for the credit

### Requirement: The credit link responds to hover and focus
On pointer hover and on keyboard focus, the credit link SHALL show the same gold underline as the footer nav links, and the flag SHALL rise slightly. When the visitor prefers reduced motion, the flag SHALL NOT move. The underline SHALL still appear.

#### Scenario: Hover
- **WHEN** a pointer visitor hovers over "Elevation Code Works"
- **THEN** the link shows a gold underline and the flag rises slightly

#### Scenario: Keyboard focus
- **WHEN** a keyboard visitor tabs to the credit link
- **THEN** the link shows a visible focus indicator and the gold underline

#### Scenario: Reduced motion
- **WHEN** a visitor who prefers reduced motion hovers over or focuses the credit link
- **THEN** the gold underline appears and the flag does not move
