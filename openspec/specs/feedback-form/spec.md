# feedback-form Specification

## Purpose

Defines how visitors send corrections and feedback to the site owner: the form at `/feedback.html`, its delivery through the host's form handling, spam protection, its behaviour with and without scripts, and the guarantee that the owner's email address is never published.

## Requirements

### Requirement: Feedback page serves a prerendered form
The site SHALL serve `/feedback.html` as prebuilt static HTML, rendered through the shared site layout. It SHALL contain one feedback form that is complete in the served HTML, including the full resort list, without running scripts.

#### Scenario: Form without JavaScript
- **WHEN** `/feedback.html` is requested and the response HTML is read without running scripts
- **THEN** it contains the feedback form with every field, and the resort dropdown lists every resort in the resort data

### Requirement: Form fields
The form SHALL have these fields, each with a visible label:
- **topic**: "Correction to resort info" (default) or "Something else"
- **resort**: optional, one option per resort plus "Not about a specific resort"
- **message**: required
- **source link**: optional, URL
- **reply email**: optional, email

It SHALL also have a hidden honeypot field. Required and typed fields SHALL be validated before submission.

#### Scenario: Resort options follow the data
- **WHEN** a resort is added to or removed from the resort data and the site is rebuilt
- **THEN** the resort dropdown gains or loses that resort, with no manual edit

#### Scenario: Missing message
- **WHEN** a visitor submits the form with an empty message
- **THEN** the form is not sent and the message field is reported as required

#### Scenario: Invalid optional fields
- **WHEN** a visitor enters a source link that isn't a URL, or a reply email that isn't an email address
- **THEN** the form is not sent and the invalid field is reported

### Requirement: Submissions reach the owner without exposing their address
Valid submissions SHALL be delivered through the host's form handling and sent to the owner as email notifications. The owner's email address SHALL NOT appear in any served file, the repository or its history, or the planning artifacts. The notification target SHALL be configured only in the host's dashboard.

#### Scenario: Submission delivered
- **WHEN** a visitor submits a valid form on the deployed site
- **THEN** the submission appears in the host's form submissions and the owner receives an email notification with every field

#### Scenario: No address in the build or repository
- **WHEN** the built site and the repository are searched for the owner's email address and for `mailto:` links
- **THEN** neither is found

### Requirement: Spam is filtered without third-party scripts
Submissions that fill the hidden honeypot field SHALL be discarded by the host and SHALL NOT trigger a notification. Spam protection SHALL NOT load scripts or frames from other origins.

#### Scenario: Bot fills the honeypot
- **WHEN** a submission arrives with the honeypot field filled
- **THEN** it is not delivered as a verified submission and no notification is sent

#### Scenario: No third-party spam scripts
- **WHEN** `/feedback.html` is loaded with the production security headers
- **THEN** it requests no script or frame from another origin and the browser reports no Content Security Policy violations

### Requirement: Submission works with and without scripts
With scripts disabled, the form SHALL submit as a same-origin POST and end on the host's success page. With scripts, it SHALL submit in place without leaving the page. On success, it SHALL replace the form with a confirmation and move focus to it. On failure, it SHALL keep the visitor's input and show an error.

#### Scenario: Scripts disabled
- **WHEN** a visitor submits a valid form with scripts disabled
- **THEN** the browser posts to the site's own origin and shows the host's success page

#### Scenario: Scripts enabled, success
- **WHEN** a visitor submits a valid form with scripts enabled and delivery succeeds
- **THEN** the page doesn't navigate, a confirmation message replaces the form, and focus moves to that message, which is announced to screen readers

#### Scenario: Scripts enabled, failure
- **WHEN** delivery fails or the network is unavailable
- **THEN** the form stays filled in, an error message is shown and announced, and the visitor can submit again

### Requirement: Resort can be pre-selected by link
When `/feedback.html` is opened with a `resort` query parameter matching a resort's slug, the form SHALL pre-select that resort and the correction topic. Unknown or missing values SHALL leave the defaults.

#### Scenario: Known resort slug
- **WHEN** `/feedback.html?resort=winter-park` is opened with scripts enabled
- **THEN** the resort dropdown shows Winter Park and the topic is "Correction to resort info"

#### Scenario: Unknown resort slug
- **WHEN** `/feedback.html?resort=not-a-resort` is opened
- **THEN** the resort dropdown shows "Not about a specific resort"

### Requirement: Reply email use is stated
The form SHALL state next to the reply email field that the address is optional and used only to reply to the visitor.

#### Scenario: Reply email note
- **WHEN** the feedback form is read
- **THEN** the reply email field's description says it's optional and used only to reply

### Requirement: Site links to the feedback form
Every page's footer nav SHALL link to `/feedback.html` with the visible label "Feedback". The About page's "How this guide works" section SHALL end with a link to the form. Each resort page, where resort pages exist, SHALL link to the form with its own `resort` parameter.

#### Scenario: Footer link
- **WHEN** any public page is read
- **THEN** its footer nav contains a link labelled "Feedback" to `/feedback.html`

#### Scenario: About page correction link
- **WHEN** the About page's "How this guide works" section is read
- **THEN** it ends with a link to `/feedback.html` whose visible text invites the reader to send a correction

#### Scenario: Resort page correction link
- **WHEN** a resort page at `/resorts/<slug>.html` is read
- **THEN** it links to `/feedback.html?resort=<slug>`
