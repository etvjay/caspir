// Docs behaviour: theme + Calm water toggles, search dialog, copy
// buttons, sidebar disclosure, "On this page" scroll-spy. No network
// except the same-origin search-index.json fetch on first open.

(function () {
  var root = document.documentElement;
  var script = document.currentScript;
  var docRoot = (script && script.dataset.root) || "";
  var searchIndexUrl = (script && script.dataset.searchIndex) || "search-index.json";

  function store(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch (e) { /* storage blocked: the choice still applies for the visit */ }
  }

  // ---- Theme toggle (aria-pressed true in light, per the design system)
  var themeBtn = document.querySelector("[data-theme-toggle]");
  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    if (themeBtn) {
      themeBtn.setAttribute("aria-pressed", theme === "light" ? "true" : "false");
      themeBtn.setAttribute("aria-label", theme === "light" ? "Switch to dark theme" : "Switch to light theme");
    }
  }
  applyTheme(root.getAttribute("data-theme") || "light");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      store("wl-theme", next);
      applyTheme(next);
    });
  }

  // ---- Calm water toggle
  var calmBtn = document.querySelector("[data-calm-toggle]");
  function applyCalm(on) {
    if (on) root.setAttribute("data-calm", "");
    else root.removeAttribute("data-calm");
    if (calmBtn) calmBtn.setAttribute("aria-pressed", on ? "true" : "false");
  }
  applyCalm(root.hasAttribute("data-calm"));
  if (calmBtn) {
    calmBtn.addEventListener("click", function () {
      var on = !root.hasAttribute("data-calm");
      store("wl-calm", on ? "1" : null);
      applyCalm(on);
    });
  }

  // ---- Sidebar disclosure (phones)
  var sideToggle = document.querySelector(".side-toggle");
  var side = document.querySelector(".side");
  if (sideToggle && side) {
    sideToggle.addEventListener("click", function () {
      var open = side.classList.toggle("open");
      sideToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  // ---- Copy buttons on code blocks
  var live = document.getElementById("docs-live");
  document.querySelectorAll(".copy-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var code = btn.closest(".code").querySelector("pre code");
      var text = code ? code.textContent : "";
      function done() {
        btn.textContent = "Copied";
        if (live) live.textContent = "Code copied to clipboard.";
        setTimeout(function () { btn.textContent = "Copy"; }, 1600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallback(); });
      } else {
        fallback();
      }
      function fallback() {
        var range = document.createRange();
        range.selectNodeContents(code);
        var sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        done();
      }
    });
  });

  // ---- "On this page" scroll-spy
  var tocLinks = document.querySelectorAll("[data-toc]");
  if ("IntersectionObserver" in window && tocLinks.length > 0) {
    var byId = {};
    tocLinks.forEach(function (a) { byId[a.dataset.toc] = byId[a.dataset.toc] || []; byId[a.dataset.toc].push(a); });
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        tocLinks.forEach(function (a) { a.removeAttribute("aria-current"); });
        (byId[entry.target.id] || []).forEach(function (a) { a.setAttribute("aria-current", "true"); });
      });
    }, { rootMargin: "-96px 0px -70% 0px" });
    document.querySelectorAll("main h2[id], main h3[id]").forEach(function (h) { observer.observe(h); });
  }

  // ---- Search dialog
  var dialog = document.getElementById("search-dialog");
  var input = document.getElementById("search-input");
  var list = document.getElementById("search-list");
  var status = document.getElementById("search-status");
  var opener = null;
  var indexPromise = null;
  var results = [];
  var active = -1;

  function loadIndex() {
    if (!indexPromise) {
      indexPromise = fetch(searchIndexUrl).then(function (r) {
        if (!r.ok) throw new Error("search index failed to load");
        return r.json();
      }).catch(function () { return []; });
    }
    return indexPromise;
  }

  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function mark(text, words) {
    var out = esc(text);
    words.forEach(function (w) {
      if (!w) return;
      var re = new RegExp("(" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig");
      out = out.replace(re, "<mark>$1</mark>");
    });
    return out;
  }
  function snippet(entry, words) {
    var hay = entry.text;
    var low = hay.toLowerCase();
    var at = -1;
    words.forEach(function (w) {
      var i = low.indexOf(w);
      if (i !== -1 && (at === -1 || i < at)) at = i;
    });
    if (at === -1) return esc(hay.slice(0, 120)) + (hay.length > 120 ? "…" : "");
    var start = Math.max(0, at - 60);
    var end = Math.min(hay.length, at + 80);
    return (start > 0 ? "…" : "") + mark(hay.slice(start, end), words) + (end < hay.length ? "…" : "");
  }

  function search(query) {
    var words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) { render([], words); return; }
    loadIndex().then(function (index) {
      var scored = [];
      index.forEach(function (entry, order) {
        var title = entry.title.toLowerCase();
        var heads = entry.headings.map(function (h) { return h.text.toLowerCase(); }).join(" ");
        var body = entry.text.toLowerCase();
        var all = title + " " + heads + " " + body;
        if (!words.every(function (w) { return all.indexOf(w) !== -1; })) return;
        var score = 0;
        var headingHit = null;
        words.forEach(function (w) {
          if (title.indexOf(w) !== -1) score += 10;
          entry.headings.forEach(function (h) {
            if (h.text.toLowerCase().indexOf(w) !== -1) { score += 5; headingHit = headingHit || h; }
          });
          if (body.indexOf(w) !== -1) score += 1;
        });
        scored.push({ entry: entry, score: score, order: order, heading: headingHit });
      });
      scored.sort(function (a, b) { return b.score - a.score || a.order - b.order; });
      render(scored.slice(0, 8), words);
    });
  }

  function render(scored, words) {
    results = scored;
    active = -1;
    list.innerHTML = "";
    input.setAttribute("aria-expanded", scored.length > 0 ? "true" : "false");
    input.removeAttribute("aria-activedescendant");
    if (words.length === 0) {
      status.textContent = "";
      return;
    }
    status.textContent = scored.length === 0
      ? "No results. Try a different word — every word must match."
      : scored.length + (scored.length === 1 ? " result" : " results");
    scored.forEach(function (item, i) {
      var entry = item.entry;
      var li = document.createElement("li");
      li.id = "search-opt-" + i;
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", "false");
      var title = document.createElement("div");
      title.className = "res-title";
      title.textContent = entry.title + (item.heading ? " — " + item.heading.text : "");
      var meta = document.createElement("div");
      meta.className = "res-meta";
      meta.textContent = entry.section + " · " + entry.title;
      var snip = document.createElement("div");
      snip.className = "res-snippet";
      snip.innerHTML = snippet(entry, words);
      li.appendChild(title);
      li.appendChild(meta);
      li.appendChild(snip);
      li.addEventListener("click", function () { openResult(i); });
      list.appendChild(li);
    });
  }

  function setActive(i) {
    var items = list.querySelectorAll("li");
    items.forEach(function (li, j) { li.setAttribute("aria-selected", j === i ? "true" : "false"); });
    active = i;
    if (i >= 0 && items[i]) input.setAttribute("aria-activedescendant", items[i].id);
    else input.removeAttribute("aria-activedescendant");
  }
  function openResult(i) {
    var item = results[i];
    if (!item) return;
    var url = docRoot + "content/" + item.entry.url;
    if (item.heading) url += "#" + item.heading.id;
    window.location.href = url;
  }

  function openSearch(from) {
    opener = from || document.activeElement;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    loadIndex();
    input.value = "";
    render([], []);
    input.focus();
  }
  function closeSearch() {
    dialog.close ? dialog.close() : dialog.removeAttribute("open");
    if (opener && opener.focus) opener.focus();
  }

  document.querySelectorAll("[data-search-open]").forEach(function (btn) {
    btn.addEventListener("click", function () { openSearch(btn); });
  });
  dialog.addEventListener("click", function (e) {
    if (e.target === dialog) closeSearch();
  });
  dialog.addEventListener("close", function () {
    if (opener && opener.focus) opener.focus();
  });
  input.addEventListener("input", function () { search(input.value); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (results.length) setActive((active + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length) setActive((active - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      openResult(active >= 0 ? active : 0);
    }
  });
  document.addEventListener("keydown", function (e) {
    var mod = e.metaKey || e.ctrlKey;
    if ((e.key === "/" && !mod && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) ||
        ((e.key === "k" || e.key === "K") && mod)) {
      e.preventDefault();
      if (dialog.open) closeSearch();
      else openSearch();
    }
  });
})();
