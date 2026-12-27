# Spec Delta

## MODIFIED Requirements

### Requirement: Accessible names include the visible label
Every link or control that shows visible text SHALL have an accessible name that contains that visible text (WCAG 2.5.3 Label in Name). The name SHALL still identify the target and the action.

#### Scenario: Trail map card
- **WHEN** a trail map card shows the rank "1" and the name "Winter Park"
- **THEN** its accessible name contains "1" and "Winter Park" in the order they appear
- **AND** it identifies the link as opening that resort's trail map

#### Scenario: Ridge flag on the home page
- **WHEN** the hero map's flag shows a resort's rank, name and details
- **THEN** the flag link's accessible name contains that visible text
- **AND** it identifies the link as jumping to that resort

#### Scenario: Hero map zoom out control
- **WHEN** the hero map shows its "Zoom out" control
- **THEN** the control's accessible name contains "Zoom out"

#### Scenario: Control with no visible text
- **WHEN** a link or button shows only an icon or image, such as the theme toggle or the trail map fan on the home page
- **THEN** it keeps a descriptive accessible name
