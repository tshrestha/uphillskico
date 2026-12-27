# Spec Delta

## ADDED Requirements

### Requirement: The flag card links to the resort's page
The flag card SHALL include a link, labelled "Details", to the page of the resort it shows. It SHALL work as an ordinary link that opens in the same tab. Activating it SHALL NOT scroll the home page, select a resort or move the camera. It SHALL NOT be a separate tab stop.

#### Scenario: Opening the resort page
- **WHEN** the flag card shows Winter Park and a visitor clicks or taps "Details"
- **THEN** the browser opens `/resorts/winter-park.html` in the same tab

#### Scenario: Link follows the card
- **WHEN** the flag card changes to another resort, by preview, selection or filtering
- **THEN** "Details" links to that resort's page

#### Scenario: Opening in a new tab
- **WHEN** a visitor opens "Details" with the browser's own new-tab action, such as Ctrl-click or Cmd-click
- **THEN** the resort's page opens in a new tab, and the home page stays where it was

#### Scenario: Fits on a phone
- **WHEN** the flag card shows any resort on a screen 320 px wide or wider
- **THEN** the whole card, including "Details", is inside the map and clear of the hero title
- **AND** "Details" is at least 40 px tall

#### Scenario: Accessible name
- **WHEN** assistive technology reads the "Details" link
- **THEN** its name contains "Details" and the resort's name

#### Scenario: Keyboard
- **WHEN** a keyboard visitor presses Enter on a selected resort, then activates the name on the ticket that receives focus
- **THEN** the same resort page opens
- **AND** the map is still a single tab stop

## MODIFIED Requirements

### Requirement: The flag card jumps to the resort's ticket
Activating the flag card, anywhere except its "Details" link, SHALL scroll to the ticket of the resort it shows and move focus to that ticket. Clicking or tapping the pin of the resort that is already selected SHALL do the same.

#### Scenario: Following the flag
- **WHEN** a visitor activates the flag card outside its "Details" link
- **THEN** the page scrolls to that resort's ticket and focus moves to it

#### Scenario: Second click on a selected pin
- **WHEN** a visitor clicks or taps the pin of the resort that's already selected
- **THEN** the page scrolls to that resort's ticket and focus moves to it
