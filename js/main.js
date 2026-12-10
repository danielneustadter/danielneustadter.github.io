// Theme toggle: persists choice, defaults to dark.
(function () {
  var root = document.documentElement;
  var btn = document.getElementById("theme-toggle");
  if (!btn) return;
  btn.addEventListener("click", function () {
    var dark = root.classList.toggle("dark");
    try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch (e) {}
  });
})();

// Mobile nav
(function () {
  var toggle = document.getElementById("nav-toggle");
  var links = document.getElementById("nav-links");
  if (!toggle || !links) return;
  function setOpen(open) {
    links.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }
  toggle.addEventListener("click", function () {
    setOpen(!links.classList.contains("open"));
  });
  links.addEventListener("click", function (e) {
    if (e.target.closest("a")) setOpen(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && links.classList.contains("open")) { setOpen(false); toggle.focus(); }
  });
})();

// Footer year
(function () {
  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();
})();

var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Scroll reveal: elements fade up as they enter the viewport, staggered within a grid.
(function () {
  var els = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window) || reduceMotion) {
    els.forEach(function (el) { el.classList.add("in"); });
    return;
  }
  els.forEach(function (el) {
    var parent = el.parentElement;
    if (parent && parent.classList.contains("grid")) {
      var idx = Array.prototype.indexOf.call(parent.children, el);
      el.style.setProperty("--d", Math.min(idx % 4, 3) * 70 + "ms");
    }
  });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add("in");
        io.unobserve(entry.target);
      }
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  els.forEach(function (el) { io.observe(el); });
})();

// Scroll progress bar and timeline line that fills as you scroll past it.
(function () {
  var root = document.documentElement;
  var timeline = document.querySelector(".timeline");
  var ticking = false;
  function update() {
    ticking = false;
    var max = root.scrollHeight - window.innerHeight;
    root.style.setProperty("--progress", max > 0 ? (window.scrollY / max).toFixed(4) : "0");
    if (timeline) {
      if (reduceMotion) { timeline.style.setProperty("--tl", "1"); return; }
      var r = timeline.getBoundingClientRect();
      var start = window.innerHeight * 0.85;
      var p = (start - r.top) / (r.height || 1);
      timeline.style.setProperty("--tl", Math.max(0, Math.min(1, p)).toFixed(4));
    }
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  window.addEventListener("resize", update);
  update();
})();

// Count-up for the hero stats (the final numbers are already in the HTML).
(function () {
  if (reduceMotion) return;
  document.querySelectorAll(".count[data-to]").forEach(function (el) {
    var to = parseInt(el.getAttribute("data-to"), 10);
    if (!to) return;
    var t0 = null, dur = 1400;
    el.textContent = "0";
    function step(t) {
      if (t0 === null) t0 = t;
      var k = Math.min(1, (t - t0) / dur);
      el.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(step);
    }
    setTimeout(function () { requestAnimationFrame(step); }, 500);
  });
})();

// Scrollspy: highlight the nav link for the section in view.
(function () {
  var links = document.querySelectorAll(".nav-links a[href^='#']");
  var map = {};
  links.forEach(function (a) {
    var sec = document.querySelector(a.getAttribute("href"));
    if (sec) map[sec.id] = a;
  });
  if (!("IntersectionObserver" in window)) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting && map[entry.target.id]) {
        links.forEach(function (a) { a.classList.remove("active"); });
        map[entry.target.id].classList.add("active");
      }
    });
  }, { rootMargin: "-40% 0px -55% 0px" });
  Object.keys(map).forEach(function (id) { io.observe(document.getElementById(id)); });
})();
