# Tasks

## 1. Baseline and page shell

- [x] 1.1 Confirm `add-about-page` is merged (`/about.html` builds with the `how-this-guide-works` section). Save a baseline build (`npm run build`, then copy `dist/` to `.baseline/dist`). Verify the snapshot contains `about.html`.
- [x] 1.2 Add `/feedback.html` to `src/data/pages.js` per design D6. Create `src/pages/feedback.astro` rendering through `Base`, with the D4 title and description, the h1 and the intro. Verify `dist/feedback.html` has one canonical (`https://uphillskico.com/feedback.html`), a title, a description and `index, follow`.

## 2. The form

- [x] 2.1 Build the Netlify form per design D1 and D2:
  - `name="feedback"`, `method="POST"`, `data-netlify="true"`, `netlify-honeypot="bot-field"`
  - the explicit `form-name` hidden input
  - the topic radios, the resort `<select>` from `resorts.json` with slug values
  - the required message, the `url` source field and the `email` reply field with its note
  - the hidden honeypot

  Verify in `dist/feedback.html` that every field has a visible `<label>`, that the dropdown has one option per resort plus "Not about a specific resort", and that the email note is connected to its field by `aria-describedby`.
- [x] 2.2 Style the form in a page stylesheet using existing tokens, with clear focus states and touch-size controls. Verify it in both themes and at 400 px wide with no horizontal scroll.
- [x] 2.3 Add the prerendered, `hidden` confirmation (`role="status"`, `tabindex="-1"`) and error (`role="alert"`) regions with the D4 copy. Verify both are in the built HTML and hidden.

## 3. Enhancement script

- [x] 3.1 Add `src/feedback.js` for `resort` pre-selection (design D3, item 1), bundled through a `<script>` import. Verify locally that `/feedback.html?resort=winter-park` selects Winter Park and the correction topic, that `?resort=not-a-resort` leaves "Not about a specific resort", and that `npm run build`'s inline-script check passes.
- [x] 3.2 Add in-place submission (design D3, item 2). Verify locally with devtools request blocking or an offline network that a failed send keeps the input and shows the error region. Verify that empty-message, bad-URL and bad-email submissions are blocked by native validation and send no request.

## 4. Links

- [x] 4.1 Add a **Feedback** link to `/feedback.html` in `Base`'s footer nav, after "About". Verify it appears in the footer of every built page.
- [x] 4.2 Append "Spotted something out of date? Send me a correction." to the About page's "How this guide works" section, linking "Send me a correction" to `/feedback.html`. Verify the link is the section's last element.
- [x] 4.3 If `src/pages/resorts/[slug].astro` exists, add a "Suggest a correction" link to `/feedback.html?resort=<slug>` on each resort page, and verify one page's link pre-selects its resort. If it doesn't exist yet, add that link as a task in `openspec/changes/add-resort-pages/tasks.md` and verify the task is there.

## 5. Headers, privacy and integration checks

- [x] 5.1 Add a `/feedback.html` must-revalidate rule to `public/_headers` and `/feedback.html` to `scripts/url-matrix.js`. Verify `dist/_headers` has the rule.
- [x] 5.2 Search `dist/` and the repository, including `git log -p` on the branch, for `mailto:` and the owner's email address, typing it in the terminal only. Verify there are no matches.
- [x] 5.3 Run `node scripts/parity-check.js .baseline/dist dist`. Verify the only differences are the added `/feedback.html` page and its sitemap `<loc>`.
- [x] 5.4 On the Netlify deploy preview:
  - confirm the `feedback` form is listed in the Netlify Forms dashboard
  - submit once with scripts (an inline confirmation appears and gets focus) and once with scripts disabled (Netlify's success page appears)
  - submit once with `bot-field` filled through devtools, and check it isn't delivered as a verified submission
  - check the browser console shows no CSP violations

  Verify the two genuine submissions appear in the dashboard with every field.
- [x] 5.5 Run `npm run lighthouse -- <preview-url>` and `node scripts/url-matrix.js <preview-url> --no-host-variants`. Verify `/feedback.html` meets every budget and returns 200 with no redirect, and that no other page regressed.
- [x] 5.6 Ask the owner to review the D4 page copy on the preview. Verify they sign off before merging.

## Workflow follow-up

- Owner, in the Netlify dashboard only: configure the email notification for the `feedback` form (design D7). After the production deploy, send one real submission and confirm the email arrives.
- Before archiving: if `add-resort-pages` is archived before this change, restate this change's `site-rendering` URL list to include the resort pages.
