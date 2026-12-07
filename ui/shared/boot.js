// boot.js — runs in <head> before first paint. Applies the stored
// theme and Calm water so there is no flash. No inline script: this
// file is loaded with <script src="boot.js">.
// Light is the DEFAULT theme here (the page is white); dark only when
// the visitor chose it. Keys: wl-theme ("light"|"dark"), wl-calm ("1").
(function () {
  var root = document.documentElement;
  try {
    var theme = localStorage.getItem("wl-theme");
    root.setAttribute("data-theme", theme === "dark" ? "dark" : "light");
    if (localStorage.getItem("wl-calm") === "1") root.setAttribute("data-calm", "");
  } catch (e) {
    root.setAttribute("data-theme", "light");
  }
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.setAttribute("data-calm", "");
  }
})();
