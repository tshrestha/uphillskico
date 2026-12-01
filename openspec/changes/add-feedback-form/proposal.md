# Proposal

## Why

The guide depends on resort data that changes several times a season, and visitors often spot an outdated price or schedule before the owner does. There's no way to report one: the site shows no contact details, and by design it shouldn't, because the repository is public and the owner's email must not be published. A form that delivers to the owner's inbox through Netlify turns visitors into a correction channel without exposing an address.

## What Changes

- Add a feedback page at `/feedback.html` with a form that Netlify Forms delivers to the owner by email notification.
- Form fields:
  - topic: "Correction to resort info" or "Something else"
  - resort: optional, a dropdown built from the resort data
  - message: required
  - source link: optional
  - reply email: optional, with a note that it's only used to reply
  - a hidden honeypot field for spam
- The form works with scripts disabled: a plain same-origin POST that ends on Netlify's default success page. With scripts, it submits in place and shows an inline confirmation or error, with no separate thank-you page.
- A `resort` query parameter pre-selects that resort, so resort-specific links can open the form ready to go.
- Link to the form from:
  - the footer nav on every page ("Feedback")
  - the end of the About page's "How this guide works" section ("Spotted something out of date? Send me a correction")
  - each resort page, once `add-resort-pages` exists
- The notification address is set only in the Netlify dashboard. It never appears in the page, the repository or these artifacts.

## Capabilities

### New Capabilities

- `feedback-form`: The site's feedback and correction form: its fields, its delivery through Netlify Forms, spam handling, its behaviour with and without scripts, the rule that the owner's address is never published, and where the site links to it.

### Modified Capabilities

- `site-rendering`: "Public page URLs are stable" adds `/feedback.html`.

## Impact

- **Code**:
  - new `src/pages/feedback.astro`
  - a small bundled script for in-place submission and `resort` pre-selection
  - form styles
  - `src/layouts/Base.astro`: footer link
  - `src/pages/about.astro`: correction link
  - `src/data/pages.js`: registry entry
  - `public/_headers`: cache rule
- **Hosting**: Netlify form detection must be enabled for the site, and an email notification configured for the form. Both are dashboard settings done by the owner, not code.
- **Privacy**: the site starts collecting visitor messages and optional email addresses, which are stored in Netlify's form submissions. The form states what the email is used for.
- **Depends on**: `add-about-page`, for the About page link. The resort page link is added by whichever of this change and `add-resort-pages` lands second.
- **Ordering**: like `add-about-page` and `add-resort-pages`, this modifies "Public page URLs are stable". The change archived later restates the full URL list.
- **Out of scope**:
  - "Suggest a correction" links on home page tickets
  - CAPTCHA (it would need a third-party script the CSP blocks)
  - auto-replies to submitters
  - storing feedback anywhere except Netlify
