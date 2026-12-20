// Resort pages (/resorts/<slug>.html): the shared theme handling and the
// trail map viewer. The page itself is static.
import { initTheme, toggleTheme, setupThemeListener } from "./utils.js";
import { bindTrailMapViewer } from "./ui.js";

initTheme();
setupThemeListener();
document.getElementById("themeToggle").addEventListener("click", toggleTheme);
bindTrailMapViewer();
