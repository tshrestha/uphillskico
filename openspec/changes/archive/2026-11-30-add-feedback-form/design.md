# Design

## Context

See proposal.md for why this change is needed. The site is static Astro output on Netlify with a strict CSP:
- `script-src 'self'`
- `form-action 'self'`
- `default-src 'self'`, which also covers `connect-src`

It has no server code, so Netlify Forms is the only backend. Netlify detects a form at deploy time by parsing the built HTML for a `data-netlify="true"` form, then accepts POSTs to the site's own origin carrying that form's `form-name`.

This change depends on `add-about-page`: the About page and its "How this guide works" section must exist. `add-resort-pages` is independent, and whichever lands second adds the resort page link.

The repository is public. The owner's notification address appears nowhere in code, config or these artifacts.

## Goals / Non-Goals

**Goals:**
- A correction channel that needs no server, no third-party script and no published address.
- Works fully with scripts disabled, and is smoother with them.
- Meets the same Lighthouse budgets as every other page, since it's in the registry.

**Non-Goals:**
- Storing or displaying feedback on the site, or triaging it in the repo.
- CAPTCHA, rate limiting or other spam measures beyond Netlify's honeypot and built-in spam filter.
- Auto-reply or confirmation emails to submitters.

## Decisions

### D1. Netlify Forms with an explicit `form-name`
`src/pages/feedback.astro` renders:

```html
<form name="feedback" method="POST" data-netlify="true" netlify-honeypot="bot-field">
```

It includes an explicit `<input type="hidden" name="form-name" value="feedback">`, so script submissions and the no-script POST carry the same identity. It has no `action`, so the no-script POST ends on Netlify's default success page.
- **Rejected:** a custom `action="/feedback-sent.html"`. It would add a page that should be `noindex` and kept out of the sitemap, which conflicts with the `seo-metadata` requirement that every page is `index, follow`. It also needs its own registry, header and audit handling, all for a no-script edge case.
- **Rejected:** a third-party form service (Formspree and similar). It needs `form-action` or `connect-src` to allow another origin, and puts visitor data with another processor.

### D2. Fields
| Name | Control | Notes |
|---|---|---|
| `topic` | radio group | "Correction to resort info" (default), "Something else" |
| `resort` | `<select>` | first option "Not about a specific resort" (empty value), then each resort by name with its `slugify(name)` as the value, built from `resorts.json` |
| `message` | `<textarea required>` | |
| `source` | `<input type="url">` | label "Link to the official source (optional)" |
| `email` | `<input type="email" autocomplete="email">` | `aria-describedby` note: "Optional. Only used to reply to you." |
| `bot-field` | text input | inside a visually hidden wrapper, `tabindex="-1"`, `autocomplete="off"`, labelled "Leave this empty"; this is the Netlify honeypot |

The resort value is the slug, not the display name, so the notification email names the resort unambiguously and matches the resort page URLs.

### D3. Progressive enhancement script
A bundled module (`src/feedback.js`, imported in a `<script>` tag so Astro bundles it, keeping the CSP check green) does two things:
1. **Pre-selection.** It reads `resort` from `location.search`. If it matches an option value, it selects that option and the correction topic.
2. **In-place submission.** On submit it:
   - lets native constraint validation run
   - stops the page from navigating
   - POSTs `new URLSearchParams(new FormData(form))` to `/` as `application/x-www-form-urlencoded`
   - while the request runs, disables the submit button and sets `aria-busy`

   On a 2xx response, it hides the form and shows a prerendered, initially `hidden` confirmation region (`role="status"`, `tabindex="-1"`), then focuses it. On any other result, it shows a prerendered error region (`role="alert"`), keeps the form's values and re-enables the button.

The confirmation and error text are prerendered in the HTML, so the script only toggles visibility.

### D4. Page copy (draft, for the owner's review)
- **Title:** `Send Feedback | Uphill Ski Colorado`
- **Description:** `Spotted outdated uphill info for a Colorado ski resort? Send a correction or feedback to Uphill Ski Colorado.`
- **h1:** Send a correction or feedback
- **Intro:** Spotted an outdated price, schedule or rule, or have an idea for the guide? Let me know. A link to the resort's official page helps me check it quickly.
- **Confirmation:** Thanks! Your message is on its way. If you left an email, I'll reply there.
- **Error:** Something went wrong sending your message. Your text is still here, so please try again in a moment.
- **Submit button:** Send

### D5. Links
- **Footer nav:** `Base` adds **Feedback** after "About".
- **Primary nav:** unchanged, to keep the header short at 400 px.
- **About page:** the "How this guide works" section ends with a paragraph: "Spotted something out of date? [Send me a correction](/feedback.html)."
- **Resort pages:** if `/resorts/<slug>.html` exists when this lands, each gets a "Suggest a correction" link to `/feedback.html?resort=<slug>`. Otherwise, a task is added to `add-resort-pages` for that change to add it.
- **Home page tickets:** no link, to avoid a third action on each of 24 tickets.

### D6. Registry and headers
- **Registry:** `{ path: "/feedback.html", lastmod: <ship date>, changefreq: "yearly", priority: "0.3" }` in `src/data/pages.js`.
- **Headers:** a `/feedback.html` must-revalidate rule in `public/_headers`.
- **URL matrix:** `scripts/url-matrix.js` adds `/feedback.html`.

### D7. Netlify configuration (owner, dashboard only)
1. Make sure form detection is enabled for the site (Forms settings).
2. After the first deploy containing the form, check a form named `feedback` is listed.
3. Add an email notification for new `feedback` submissions, sent to the owner's address, in the site's notification settings. The address is typed into the dashboard only.

## Risks / Trade-offs

- **[Form detection is off and submissions 404 or vanish silently]** → D7 step 2 checks the form is detected. The deploy-preview test submits a real message end to end.
- **[Spam gets through the honeypot]** → Netlify's built-in spam filter is a second layer. If volume becomes a problem, add a server-side check with a Netlify Function in a later change, since the CSP rules out reCAPTCHA scripts.
- **[No-script visitors see Netlify's generic success page]** → An acceptable small cost compared with adding a `noindex` page. That page offers a link back to the site.
- **[Visitor email addresses are stored at Netlify]** → The address is optional, its use is stated, and old submissions can be deleted from the dashboard.
- **[The owner's address leaks into the repo through a config file or commit]** → Notifications are dashboard-only by design. A task greps the build and repository before merge.
- **[Testing needs a real Netlify deploy]** → `astro dev` and `astro preview` don't process Netlify Forms. End-to-end checks run on a deploy preview, or on production right after deploy if preview submissions aren't delivered.

## Migration Plan

1. Implement on a branch after `add-about-page` is merged. Run `npm run build` (including the inline-script check) and `npm run lint`.
2. Run `scripts/parity-check.js` against a baseline build. The only expected differences are `/feedback.html` and its sitemap entry.
3. On the deploy preview:
   - confirm the `feedback` form is detected
   - submit once with scripts and once without
   - submit once with the honeypot filled (through devtools)
   - run Lighthouse and the URL matrix
4. Owner configures the email notification (D7), then deploys to production and sends one real test submission.
5. **Rollback:** Netlify instant rollback. Removing the footer and About links with the page leaves no dead links.
