// Feedback page: theme handling plus progressive enhancement of the Netlify
// form. Without this script the form still posts normally and ends on
// Netlify's success page (openspec add-feedback-form design D3).
import { initTheme, toggleTheme, setupThemeListener } from "./utils.js";

initTheme();
setupThemeListener();
document.getElementById("themeToggle").addEventListener("click", toggleTheme);

const form = document.getElementById("feedbackForm");

// ?resort=<slug> pre-selects that resort and the correction topic. Unknown or
// empty values leave the defaults.
const requested = new URLSearchParams(window.location.search).get("resort");
const resortSelect = form.elements.namedItem("resort");
const match = requested
  ? [...resortSelect.options].find((o) => o.value && o.value === requested)
  : undefined;
if (match) {
  resortSelect.value = match.value;
  form.querySelector(
    'input[name="topic"][value="Correction to resort info"]',
  ).checked = true;
}

// In-place submission. The submit event only fires once native validation
// passes, so invalid input never reaches fetch.
const sent = document.getElementById("feedbackSent");
const error = document.getElementById("feedbackError");
const submit = form.querySelector('button[type="submit"]');

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  // Hide a previous error so a repeat failure is announced again
  error.hidden = true;
  submit.disabled = true;
  form.setAttribute("aria-busy", "true");

  let delivered;
  try {
    const response = await fetch("/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(new FormData(form)),
      // A hung request counts as a failure rather than a stuck button
      signal: AbortSignal.timeout(20000),
    });
    delivered = response.ok;
  } catch {
    delivered = false;
  }

  form.removeAttribute("aria-busy");
  if (delivered) {
    form.hidden = true;
    sent.hidden = false;
    sent.focus();
  } else {
    error.hidden = false;
    submit.disabled = false;
    // Disabling the focused button dropped focus to <body>; put it back so a
    // keyboard user can retry from where they were
    if (document.activeElement === document.body) submit.focus();
  }
});
