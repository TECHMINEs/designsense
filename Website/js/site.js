/* ================================================================
   D.S. Design Sense LLP - site behaviour
   Vanilla JavaScript + GSAP/ScrollTrigger (animation) + Lenis
   (smooth scrolling). Every feature is its own small function and
   checks that its markup exists before doing anything.
   ================================================================ */

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches || /[?&]static\b/.test(location.search);
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const hasGSAP = typeof window.gsap !== "undefined";
document.documentElement.classList.add("js");

let lenis = null;

document.addEventListener("DOMContentLoaded", () => {
  if (hasGSAP) gsap.registerPlugin(ScrollTrigger);
  setupSmoothScroll();
  setupPageTransitions();
  setupTheme();
  setupMasthead();
  setupMenu();
  setupCursor();
  setupMagnetic();
  setupFooter();

  setupPreloader().then(() => {
    revealOnScroll();
    setupHero();
    setupMast();
    setupStatement();
    setupMarquee();
    setupProcess();
    setupServiceIndex();
    setupReel();
    setupHorizontal();
    setupCounters();
    setupParallax();
    setupChapters();
    setupTimeline();
    setupDisciplines();
    setupTilt();
  });

  // Interactive tools work immediately, even before the intro finishes
  setupPlanExplorers();
  setupElevation();
  setupCompare();
  setupAnatomy();
  setupMaterials();
  setupGallery();
  setupFilters();
  setupProjects();
  setupToTop();
  setupMandala();
});

/* ---------------- Smooth scrolling ---------------- */
function setupSmoothScroll() {
  if (reduceMotion || typeof window.Lenis === "undefined") return;
  lenis = new Lenis({ duration: 1.1, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true, wheelMultiplier: 1.0, touchMultiplier: 1.8 });
  if (hasGSAP) {
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  } else {
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  // In-page anchor links scroll smoothly too
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (id.length < 2) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -80 });
    });
  });
}

/* ---------------- Preloader: home page, first visit of the session, about a second ---------------- */
function setupPreloader() {
  const loader = document.querySelector(".loader");
  if (!loader) return Promise.resolve();
  let seen = false;
  try { seen = sessionStorage.getItem("ds-intro") === "1"; } catch (e) { /* storage blocked */ }
  if (seen || reduceMotion || !hasGSAP) { loader.remove(); return Promise.resolve(); }
  try { sessionStorage.setItem("ds-intro", "1"); } catch (e) { /* storage blocked */ }
  return new Promise((resolve) => {
    let finished = false;
    const done = () => { if (finished) return; finished = true; loader.remove(); resolve(); };
    const count = loader.querySelector(".loader-count b"), c = { v: 0 };
    gsap.timeline({ onComplete: done })
      .to(".loader-logo", { clipPath: "inset(0 0% 0 0)", duration: 0.8, ease: "power2.inOut" }, 0)
      .to(".loader-bar i", { scaleX: 1, duration: 0.85, ease: "power2.inOut" }, 0)
      .to(c, { v: 100, duration: 0.85, ease: "power2.inOut", onUpdate: () => { count.textContent = String(Math.round(c.v)).padStart(3, "0"); } }, 0)
      .to(".loader-inner", { y: -20, opacity: 0, duration: 0.3, ease: "power2.in" }, 0.9)
      .to(loader, { clipPath: "inset(0 0 100% 0)", duration: 0.55, ease: "expo.inOut" }, 1.0);
    setTimeout(done, 2600);
  });
}

/* ---------------- Page transitions: a drawing sheet slides over, names the next page, and lifts once it has loaded ---------------- */
function setupPageTransitions() {
  const root = document.documentElement;
  const wipe = document.querySelector(".wipe");
  let stored = null;
  try { stored = sessionStorage.getItem("ds-wipe"); sessionStorage.removeItem("ds-wipe"); } catch (e) { /* storage blocked */ }
  if (!wipe || !hasGSAP || reduceMotion) { root.classList.remove("wipe-in"); return; }
  const under = wipe.querySelector(".wipe-under"), panel = wipe.querySelector(".wipe-panel");
  const sheet = wipe.querySelector(".wipe-sheet"), logo = wipe.querySelector(".wipe-logo");
  const label = wipe.querySelector(".wipe-label > span"), line = wipe.querySelector(".wipe-line i");
  const sheetNo = wipe.querySelector(".wipe-no");
  const PAGES = { "": ["Home", 1], index: ["Home", 1], about: ["Studio", 2], portfolio: ["Work", 3], services: ["Services", 4], speciality: ["Vaastu & craft", 5], explore: ["Explore 3D", 6], contact: ["Contact", 7] };
  const pageFor = (u, a) => {
    const file = u.pathname.split("/").pop().replace(/\.html$/, "");
    if (!/\/work\//.test(u.pathname)) return PAGES[file] || ["", 1];
    const t = a ? (a.getAttribute("aria-label") || a.textContent || "").replace(/\s+/g, " ").trim() : "";
    return [t && t.length <= 28 ? t : (document.title.split(" | ")[0] || "Work"), 3];
  };
  const fill = ([name, no]) => { label.textContent = name; sheetNo.textContent = String(no).padStart(2, "0"); };
  const parts = [under, panel, sheet, logo, label, line];

  // GSAP owns the transforms from here (CSS translateY(100%) would otherwise be read back as pixels)
  gsap.set([under, panel], { y: 0, yPercent: stored ? 0 : 100 });

  // Arriving: the sheet is already down (set before first paint). Finish the line, then lift both layers away.
  if (stored) {
    const here = pageFor(location, null);
    fill(/\/work\//.test(location.pathname) ? [(document.title.split(" | ")[0] || "Work").trim(), 3] : here);
    gsap.set(sheet, { autoAlpha: 1 }); gsap.set(logo, { clipPath: "inset(0 0% 0 0)" }); gsap.set(label, { yPercent: 0 }); gsap.set(line, { scaleX: 0.7 });
    root.classList.remove("wipe-in");
    gsap.timeline({ delay: 0.05, onComplete: () => gsap.set([under, panel], { yPercent: 100 }) })
      .to(line, { scaleX: 1, duration: 0.32, ease: "power2.out" })
      .to(label, { yPercent: -110, duration: 0.42, ease: "power3.in" }, 0.16)
      .to([logo, sheet], { autoAlpha: 0, duration: 0.3, ease: "power2.in" }, 0.18)
      .to(line, { scaleX: 0, transformOrigin: "right", duration: 0.35, ease: "power2.in" }, 0.24)
      .to(panel, { yPercent: -100, duration: 0.8, ease: "expo.inOut" }, 0.4)
      .to(under, { yPercent: -100, duration: 0.8, ease: "expo.inOut" }, 0.48);
  }

  const internal = (a) => {
    const u = new URL(a.href, location.href);
    const samePageHash = u.pathname === location.pathname && u.hash;
    return u.origin === location.origin && /\.html$|\/$/.test(u.pathname) && !a.hasAttribute("download") && a.target !== "_blank" && !samePageHash ? u : null;
  };
  const seen = new Set();
  const prefetch = (e) => {
    const a = e.target.closest && e.target.closest("a[href]");
    const u = a && internal(a);
    if (!u || seen.has(u.pathname)) return;
    seen.add(u.pathname);
    document.head.appendChild(Object.assign(document.createElement("link"), { rel: "prefetch", href: u.href }));
  };
  document.addEventListener("pointerover", prefetch, { passive: true });
  document.addEventListener("touchstart", prefetch, { passive: true });

  // Leaving: a shaded layer leads, the sheet follows, its border and notes settle, the logo draws in, the page name rises
  let leaving = false;
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const u = internal(a);
    if (!u || u.href === location.href) return;
    e.preventDefault();
    if (leaving) return;
    leaving = true;
    try { sessionStorage.setItem("ds-wipe", "1"); } catch (err) { /* storage blocked */ }
    fill(pageFor(u, a));
    let gone = false;
    const go = () => { if (gone) return; gone = true; location.href = u.href; };
    gsap.killTweensOf(parts);
    gsap.timeline({ onComplete: go })
      .fromTo(under, { yPercent: 100 }, { yPercent: 0, duration: 0.62, ease: "expo.inOut" }, 0)
      .fromTo(panel, { yPercent: 100 }, { yPercent: 0, duration: 0.62, ease: "expo.inOut" }, 0.07)
      .fromTo(sheet, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35, ease: "power1.out" }, 0.4)
      .fromTo(logo, { autoAlpha: 1, clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.5, ease: "power2.inOut" }, 0.38)
      .fromTo(label, { yPercent: 110 }, { yPercent: 0, duration: 0.6, ease: "expo.out" }, 0.44)
      .fromTo(line, { scaleX: 0, transformOrigin: "left" }, { scaleX: 0.7, duration: 0.5, ease: "power2.inOut" }, 0.46);
    setTimeout(go, 1400);
  });
  // Back/forward from the browser cache: put the sheet away
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    leaving = false;
    gsap.killTweensOf(parts);
    gsap.set([under, panel], { yPercent: 100 });
  });
}

/* ---------------- Day and night ---------------- */
function setupTheme() {
  const root = document.documentElement;
  const buttons = document.querySelectorAll("[data-theme-toggle]");
  const sync = () => {
    const dark = root.dataset.theme === "dark";
    buttons.forEach((b) => {
      b.setAttribute("aria-pressed", String(dark));
    });
    // banner logos: the night file keeps the firm's plum and turns only the black and grey light
    document.querySelectorAll(".masthead img.lockup-logo, .minibar .mini-brand img").forEach((img) => {
      img.src = img.getAttribute("src").replace(/ds-logo(-night)?\.svg/, dark ? "ds-logo-night.svg" : "ds-logo.svg");
    });
  };
  const flip = () => {
    const dark = root.dataset.theme !== "dark";
    if (dark) root.dataset.theme = "dark"; else delete root.dataset.theme;
    try { localStorage.setItem("ds-theme", dark ? "dark" : "light"); } catch (e) { /* storage blocked */ }
    sync();
  };
  buttons.forEach((b) => b.addEventListener("click", () => {
    if (document.startViewTransition && !reduceMotion) document.startViewTransition(flip);
    else flip();
  }));
  sync();
}

/* ---------------- Masthead + compact bar ---------------- */
function setupMasthead() {
  const mast = document.querySelector(".masthead");
  const bar = document.querySelector(".minibar");
  const page = document.body.dataset.page;
  document.querySelectorAll(`[data-nav="${page}"]`).forEach((a) => a.setAttribute("aria-current", "page"));
  if (!mast || !bar) return;
  const update = () => {
    const past = mast.getBoundingClientRect().bottom < -40;
    bar.classList.toggle("is-on", past);
  };
  update();
  window.addEventListener("scroll", update, { passive: true });
}

/* ---------------- Focus trap helper for modal overlays ---------------- */
function trapFocus(container, e) {
  if (e.key !== "Tab") return;
  const focusables = [...container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null);
  if (!focusables.length) return;
  const first = focusables[0], last = focusables[focusables.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

/* ---------------- Full-screen menu ---------------- */
function setupMenu() {
  const menu = document.querySelector(".menu");
  if (!menu) return;
  const openers = document.querySelectorAll("[data-menu-open]");
  const closer = menu.querySelector(".menu-close");
  let last = null;
  const open = () => {
    last = document.activeElement;
    menu.classList.add("is-open");
    menu.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    openers.forEach((b) => b.setAttribute("aria-expanded", "true"));
    if (lenis) lenis.stop();
    closer.focus();
  };
  const close = () => {
    menu.classList.remove("is-open");
    menu.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    openers.forEach((b) => b.setAttribute("aria-expanded", "false"));
    if (lenis) lenis.start();
    if (last) last.focus();
  };
  openers.forEach((b) => b.addEventListener("click", open));
  closer.addEventListener("click", close);
  document.addEventListener("keydown", (e) => {
    if (!menu.classList.contains("is-open")) return;
    if (e.key === "Escape") close();
    else trapFocus(menu, e);
  });
}

/* ---------------- Drafting-crosshair cursor ---------------- */
/* The crosshair sits exactly on the pointer; the bracket frame follows on a short tether, so
   the crosshair never drifts more than a few pixels inside it. Touch and pen input hide it. */
function setupCursor() {
  const cursor = document.querySelector(".cursor");
  if (!cursor || !finePointer) { if (cursor) cursor.remove(); return; }
  document.documentElement.classList.add("has-cursor");
  const dot = cursor.querySelector(".cursor-dot");
  const ring = cursor.querySelector(".cursor-ring");
  const TETHER = 3.5;          // furthest the crosshair may sit from the frame's centre, in px
  const RATE = reduceMotion ? 1 : 0.42; // share of the gap closed per 60 Hz frame
  let x = -100, y = -100, rx = -100, ry = -100, raf = 0, last = 0, live = false;
  const place = (el, px, py) => { el.style.transform = `translate3d(${px}px,${py}px,0)`; };
  const tick = (now) => {
    const dt = last ? Math.min(64, now - last) : 16.7; last = now;
    const k = 1 - Math.pow(1 - RATE, dt / 16.7);
    rx += (x - rx) * k; ry += (y - ry) * k;
    let dx = rx - x, dy = ry - y;
    const d = Math.hypot(dx, dy);
    if (d > TETHER) { rx = x + dx / d * TETHER; ry = y + dy / d * TETHER; }
    place(dot, x, y);
    place(ring, rx, ry);
    if (d > 0.15) raf = requestAnimationFrame(tick);
    else { rx = x; ry = y; place(ring, rx, ry); raf = 0; last = 0; }
  };
  const interactive = "a, button, summary, label, select, [role=button], [tabindex]:not([tabindex='-1']), input[type=range], input[type=radio], input[type=checkbox]";
  const typing = "input:not([type=range]):not([type=radio]):not([type=checkbox]), textarea, [contenteditable]";
  const dark = ".night, .cta-big, .menu, .lightbox, .hero3d, .x3d-modal";
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType && e.pointerType !== "mouse") { if (live) { live = false; cursor.classList.remove("is-live"); } return; }
    x = e.clientX; y = e.clientY;
    if (!live) { live = true; rx = x; ry = y; place(dot, x, y); place(ring, x, y); cursor.classList.add("is-live"); return; }
    // the crosshair moves in the event itself, the frame on the next frame
    place(dot, x, y);
    if (!raf) raf = requestAnimationFrame(tick);
  }, { passive: true });
  let lastEl = null;
  document.addEventListener("pointerover", (e) => {
    const el = e.target instanceof Element ? e.target : null;
    if (!el || el === lastEl) return;
    lastEl = el;
    const set = (c, on) => { if (cursor.classList.contains(c) !== on) cursor.classList.toggle(c, on); };
    set("is-link", !!el.closest(interactive) && !el.closest(".x3d canvas"));
    set("is-hidden", !!el.closest(typing));
    set("on-dark", !!el.closest(dark));
  }, { passive: true });
  window.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") cursor.classList.add("is-down"); }, { passive: true });
  window.addEventListener("pointerup", () => cursor.classList.remove("is-down"), { passive: true });
  document.addEventListener("pointerleave", () => { live = false; cursor.classList.remove("is-live"); });
  window.addEventListener("blur", () => { live = false; cursor.classList.remove("is-live", "is-down"); });
}

/* ---------------- Magnetic buttons ---------------- */
function setupMagnetic() {
  if (!finePointer || reduceMotion) return;
  document.querySelectorAll("[data-magnetic]").forEach((el) => {
    const strength = Number(el.dataset.magnetic) || 0.35;
    let r = null;
    // measured once on entry: measuring while the button is already pulled would make it chase itself
    el.addEventListener("pointerenter", () => { el.style.transition = ""; el.style.transform = ""; r = el.getBoundingClientRect(); });
    el.addEventListener("pointermove", (e) => {
      if (!r) r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      el.style.transform = `translate(${dx * strength}px, ${dy * strength}px)`;
    });
    el.addEventListener("pointerleave", () => {
      el.style.transition = "transform .6s cubic-bezier(.22,1,.36,1)";
      el.style.transform = ""; r = null;
      setTimeout(() => { if (!r) el.style.transition = ""; }, 600);
    });
  });
}

/* ---------------- Home hero: scrolling "builds" the house ---------------- */
function setupHero() {
  const hero = document.querySelector(".hero3d");
  if (!hero || !hasGSAP || reduceMotion) return;
  splitLines(hero.querySelector("h1"));
  gsap.from(hero.querySelectorAll("h1 .split-line > span"), { yPercent: 110, duration: 1.2, ease: "expo.out", stagger: 0.08, delay: 0.15 });
  gsap.from(hero.querySelectorAll(".label, .lead, .hero-ctas, .hero3d-meta"), { y: 24, opacity: 0, duration: 1, ease: "power3.out", stagger: 0.08, delay: 0.4 });
}

/* The banner sketch pauses when it is off screen (saves battery) */
function setupMast() {
  const svg = document.querySelector(".mast-drawing");
  if (!svg || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(([en]) => svg.classList.toggle("paused", !en.isIntersecting)).observe(svg);
}

/* Split a heading into lines (keeps inline elements like <span class="script">) */
function splitLines(el) {
  if (!el || el.dataset.split === "done") return;
  const html = el.innerHTML.split(/<br\s*\/?>/i);
  el.innerHTML = html.map((line) => `<span class="split-line"><span>${line.trim()}</span></span>`).join("");
  el.dataset.split = "done";
}

/* ---------------- Generic reveals ---------------- */
function revealOnScroll() {
  if (!hasGSAP || reduceMotion) {
    document.querySelectorAll("[data-reveal], [data-reveal-img]").forEach((el) => { el.style.opacity = 1; el.style.transform = "none"; el.style.clipPath = "none"; });
    return;
  }
  document.querySelectorAll("[data-split]").forEach((h) => {
    splitLines(h);
    gsap.from(h.querySelectorAll(".split-line > span"), {
      yPercent: 110, duration: 1.1, ease: "expo.out", stagger: 0.08,
      scrollTrigger: { trigger: h, start: "top 88%" }
    });
  });
  gsap.utils.toArray("[data-reveal]").forEach((el) => {
    gsap.to(el, { opacity: 1, y: 0, duration: 1.1, ease: "power3.out", delay: Number(el.dataset.delay) || 0, scrollTrigger: { trigger: el, start: "top 90%" } });
  });
  gsap.utils.toArray("[data-reveal-img]").forEach((el) => {
    const img = el.querySelector("img");
    const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top 85%" } });
    tl.to(el, { clipPath: "inset(0% 0 0 0)", duration: 1.3, ease: "expo.inOut" });
    if (img) tl.to(img, { scale: 1, duration: 1.6, ease: "expo.out" }, 0.1);
  });
}

/* ---------------- Statement: words fill in as you scroll ---------------- */
function setupStatement() {
  document.querySelectorAll("[data-scrub-words]").forEach((el) => {
    // Wrap every word; words inside .script keep that style
    const out = [];
    el.childNodes.forEach((node) => {
      if (node.nodeType === 3) {
        node.textContent.split(/(\s+)/).forEach((w) => out.push(/^\s+$/.test(w) ? w : (w ? `<span class="w">${w}</span>` : "")));
      } else {
        node.textContent.split(/(\s+)/).forEach((w) => out.push(/^\s+$/.test(w) ? w : (w ? `<span class="w script">${w}</span>` : "")));
      }
    });
    el.innerHTML = out.join("");
    const words = el.querySelectorAll(".w");
    if (!hasGSAP || reduceMotion) { words.forEach((w) => w.classList.add("on")); return; }
    ScrollTrigger.create({
      trigger: el, start: "top 80%", end: "bottom 45%", scrub: true,
      onUpdate: (self) => {
        const n = Math.round(self.progress * words.length);
        words.forEach((w, i) => w.classList.toggle("on", i < n));
      }
    });
  });
}

/* ---------------- Marquee (speeds up with scroll velocity, gated when offscreen) ---------------- */
function setupMarquee() {
  document.querySelectorAll(".marquee").forEach((m) => {
    const track = m.querySelector(".marquee-track");
    if (!track) return;
    const first = track.firstElementChild;
    track.appendChild(first.cloneNode(true));
    if (reduceMotion) return;
    let x = 0, w = first.offsetWidth || 1, speed = 36, boost = 0, dir = -1, visible = true, lastT = performance.now(), raf = 0;
    if ("ResizeObserver" in window) {
      new ResizeObserver(() => { w = first.offsetWidth || 1; }).observe(first);
    }
    if (lenis) lenis.on("scroll", (e) => { boost = Math.min(Math.abs(e.velocity) * 14, 700); dir = e.direction === -1 ? 1 : -1; });
    const tick = (now) => {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = Math.min((now - lastT) / 1000, 0.05);
      lastT = now;
      x += (speed + boost) * dir * dt;
      boost *= Math.pow(0.92, dt * 60);
      if (x <= -w) x += w;
      if (x > 0) x -= w;
      track.style.transform = `translate3d(${x}px,0,0)`;
      raf = requestAnimationFrame(tick);
    };
    const start = () => { if (!raf && visible && !document.hidden) { lastT = performance.now(); raf = requestAnimationFrame(tick); } };
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) start(); }, { rootMargin: "120px" }).observe(m);
    }
    document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });
    start();
  });
}

/* ---------------- Paper to place: pinned process ---------------- */
function setupProcess() {
  // Sticky drawing beside freely scrolling steps (no pinning, so the page never "holds")
  const sec = document.querySelector(".process");
  if (!sec) return;
  const figs = [...sec.querySelectorAll(".process-visual figure")];
  const steps = [...sec.querySelectorAll(".process-steps li")];
  const list = sec.querySelector(".process-steps");
  const count = sec.querySelector(".process-count");
  const n = figs.length;
  const set = (i) => {
    steps.forEach((st, k) => st.classList.toggle("on", k === i));
    figs.forEach((f, k) => f.classList.toggle("shown", k <= i));
    if (count) count.textContent = `${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`;
  };
  set(0);
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) set(steps.indexOf(en.target)); });
  }, { rootMargin: "-45% 0px -45% 0px" });
  steps.forEach((st) => io.observe(st));
  // project switch: every stage swaps to the other house, with a short fade
  const switches = [...sec.querySelectorAll("[data-proj]")];
  const visual = sec.querySelector(".process-visual");
  const go = sec.querySelector(".proc-go");
  let proj = "pr";
  const setImg = (img, src, alt, fit) => { img.removeAttribute("srcset"); img.removeAttribute("sizes"); img.src = src; img.alt = alt; img.classList.toggle("contain", fit === "contain"); };
  const apply = (k) => {
    figs.forEach((f, i) => {
      const d = f.dataset, src = d[k + "Src"], alt = d[k + "Alt"], fit = d[k + "Fit"], cap = d[k + "Cap"];
      setImg(f.querySelector("img"), src, alt, fit);
      f.querySelector("figcaption").textContent = cap;
      const st = steps[i];
      if (st) { st.querySelector(".no").textContent = cap; const m = st.querySelector(".mob-img img"); if (m) setImg(m, src, alt, fit); }
    });
    if (go) go.href = go.dataset[k + "Href"];
  };
  // fetch the other house's drawings ahead, so a switch never shows an empty frame
  setTimeout(() => figs.forEach((f) => { const im = new Image(); im.src = f.dataset.agSrc; }), 2500);
  switches.forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.proj;
    if (k === proj) return;
    proj = k;
    switches.forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.proj === k)));
    if (!visual || reduceMotion) { apply(k); return; }
    visual.classList.add("swapping");
    setTimeout(() => { apply(k); requestAnimationFrame(() => visual.classList.remove("swapping")); }, 280);
  }));
  let ticking = false;
  const progress = () => {
    ticking = false;
    const r = list.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight * 0.5 - r.top) / r.height));
    list.style.setProperty("--p", p.toFixed(3));
  };
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(progress); } }, { passive: true });
  progress();
}

/* ---------------- Service index: floating image follows the cursor ---------------- */
function setupServiceIndex() {
  // Calm split view: pointing at (or focusing) a service wipes the framed preview to its image
  const split = document.querySelector(".svc-split");
  if (!split) return;
  const links = [...split.querySelectorAll(".svc-index a")];
  const figs = [...split.querySelectorAll(".svc-fig")];
  const num = split.querySelector(".svc-num"), cap = split.querySelector(".svc-cap-t");
  let cur = 0;
  const set = (i) => {
    if (i === cur) return;
    const prev = cur; cur = i;
    links.forEach((a, k) => a.classList.toggle("on", k === i));
    figs.forEach((f, k) => { f.classList.toggle("on", k === i); f.classList.toggle("was", k === prev); });
    num.textContent = String(i + 1).padStart(2, "0");
    cap.innerHTML = links[i].querySelector("strong").innerHTML;
  };
  links.forEach((a, k) => { a.addEventListener("pointerenter", () => set(k)); a.addEventListener("focus", () => set(k)); });
}

/* ---------------- Horizontal gallery (desktop pin) ---------------- */
function setupHorizontal() {
  const sec = document.querySelector(".hscroll");
  if (!sec || !hasGSAP || reduceMotion) return;
  const mm = gsap.matchMedia();
  mm.add("(min-width: 992px)", () => {
    const track = sec.querySelector(".hscroll-track");
    const bar = sec.querySelector(".hscroll-bar i");
    const dist = () => track.scrollWidth - innerWidth;
    const tween = gsap.to(track, {
      x: () => -dist(), ease: "none",
      scrollTrigger: {
        trigger: sec, start: "top top", end: () => "+=" + dist(), pin: true, scrub: 0.8, invalidateOnRefresh: true,
        onUpdate: (self) => { if (bar) bar.style.transform = `scaleX(${self.progress})`; }
      }
    });
    sec.querySelectorAll(".hpanel img").forEach((img) => {
      gsap.fromTo(img, { xPercent: -6 }, { xPercent: 6, ease: "none", scrollTrigger: { trigger: img.closest(".hpanel"), containerAnimation: tween, start: "left right", end: "right left", scrub: true } });
    });
  });
}

/* ---------------- Count-up figures ---------------- */
function setupCounters() {
  document.querySelectorAll("[data-count]").forEach((el) => {
    const end = Number(el.dataset.count);
    if (!hasGSAP || reduceMotion) { el.textContent = end; return; }
    const o = { v: 0 };
    gsap.to(o, { v: end, duration: 1.8, ease: "power2.out", scrollTrigger: { trigger: el, start: "top 85%" }, onUpdate: () => { el.textContent = Math.round(o.v); } });
  });
}

/* ---------------- Image parallax ---------------- */
function setupParallax() {
  if (!hasGSAP || reduceMotion) return;
  document.querySelectorAll("[data-parallax]").forEach((img) => {
    const amt = Number(img.dataset.parallax) || 8;
    gsap.fromTo(img, { yPercent: -amt }, { yPercent: amt, ease: "none", scrollTrigger: { trigger: img.parentElement, start: "top bottom", end: "bottom top", scrub: true } });
  });
}

/* ---------------- Services: sticky image follows the chapter in view ---------------- */
function setupChapters() {
  const visual = document.querySelector(".ch-visual");
  if (!visual) return;
  const imgs = visual.querySelectorAll("img");
  const no = visual.querySelector(".big-no");
  const chapters = document.querySelectorAll(".chapter");
  const set = (i) => {
    imgs.forEach((im, k) => im.classList.toggle("on", k === i));
    if (no) no.textContent = String(i + 1).padStart(2, "0");
  };
  set(0);
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) set([...chapters].indexOf(en.target)); });
  }, { rootMargin: "-45% 0px -45% 0px" });
  chapters.forEach((c) => io.observe(c));
}

/* ---------------- Process timeline line ---------------- */
function setupTimeline() {
  document.querySelectorAll(".timeline").forEach((tl) => {
    const fill = tl.querySelector(".fill");
    if (!fill || !hasGSAP || reduceMotion) { if (fill) fill.style.transform = "none"; return; }
    const vertical = matchMedia("(max-width: 767.98px)").matches;
    gsap.to(fill, { [vertical ? "scaleY" : "scaleX"]: 1, ease: "none", scrollTrigger: { trigger: tl, start: "top 80%", end: "bottom 60%", scrub: true } });
  });
}

/* ---------------- Line icons draw themselves ---------------- */
function setupDisciplines() {
  document.querySelectorAll(".disc svg").forEach((svg) => {
    const parts = svg.querySelectorAll("path, line, rect, circle, polyline");
    if (!hasGSAP || reduceMotion) return;
    parts.forEach((p) => { const l = p.getTotalLength ? p.getTotalLength() : 200; p.style.strokeDasharray = l; p.style.strokeDashoffset = l; });
    gsap.to(parts, { strokeDashoffset: 0, duration: 1.6, ease: "power2.inOut", stagger: 0.08, scrollTrigger: { trigger: svg, start: "top 85%" } });
  });
}

/* ---------------- Subtle 3D tilt on value cards ---------------- */
function setupTilt() {
  if (!finePointer || reduceMotion) return;
  document.querySelectorAll("[data-tilt]").forEach((card) => {
    let r = null;
    card.addEventListener("pointerenter", () => { r = card.getBoundingClientRect(); });
    card.addEventListener("pointermove", (e) => {
      if (!r) r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `perspective(900px) rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 9).toFixed(2)}deg) translateY(-4px)`;
    });
    card.addEventListener("pointerleave", () => { card.style.transform = ""; r = null; });
  });
}

/* ---------------- Floor-plan explorer ---------------- */
const PLAN_NOTES = {
  "Drawing room": "The formal living room, facing the front with an openable glass window.",
  "Dining area": "Beside the kitchen, with a crockery unit and a soundproof sliding window.",
  "Kitchen": "A long kitchen with a breakfast counter opening to the family lobby.",
  "Puja room": "A dedicated prayer room behind an MDF jali partition, with an L-type window.",
  "Parents' bedroom": "Ground-floor suite with its own dressing area and bathroom: no stairs needed.",
  "Guest bedroom": "Guest suite with wardrobes, a dress area and an attached bathroom.",
  "Lobby & informal sitting": "The heart of the home: family sitting around the glass-railed staircase and lift.",
  "Entrance foyer": "A welcoming arrival space beside the drawing room.",
  "Powder room": "A guest washroom with a sleek cabinet mirror, off the lobby.",
  "Lift": "A lift serves every floor, from the ground floor up to the terrace.",
  "Staircase": "Glass-railed staircase: 4'-3\" wide, with 11½\" treads.",
  "Store": "Storage next to the kitchen and service area.",
  "Dressing": "Walk-in dressing between the parents' bedroom and bathroom.",
  "Master bedroom": "The main suite, with a dress area and a large bathroom.",
  "Daughter's room": "A generous bedroom with a study table, book shelf and attached toilet.",
  "Bedroom 4": "A fourth bedroom with its own wardrobes.",
  "Kitchenette": "A compact kitchen on the bedroom floor.",
  "Lift lobby": "Lift lobby on every level, so each floor works on its own.",
  "Double-height cut-out": "An opening over the lobby below, which makes the ground floor double height.",
  "Terrace garden": "A terrace garden beside the bedrooms.",
  "Covered verandah": "A shaded verandah with a 3'-0\" parapet.",
  "Toilet": "Attached toilet with shower and vanity.",
  "Home theatre": "A dedicated home theatre on the top floor.",
  "Luxury bathroom": "A luxury bathroom with a jacuzzi and storage.",
  "Open garden": "An open-air garden on the top floor.",
  "Bedroom": "A bedroom with a study table and its own balcony.",
  "Lift & lift lobby": "The lift arrives in its own lobby on the top floor."
};
const PLAN_DIMS = {
  ground: { "Drawing room": "18'-8½\" × 13'-10\"", "Parents' bedroom": "15'-4½\" × 14'-6\"", "Guest bedroom": "12'-6\" × 16'-5\"", "Lobby & informal sitting": "16'-1½\" × 29'-6\"", "Entrance foyer": "12'-1\" × 13'-10\"", "Powder room": "4'-9\" × 6'-6\"", "Staircase": "4'-3\" wide", "Store": "4'-6\" × 6'-4½\"", "Lift": "5'-3\" × 5'-2\"", "Kitchen": "11'-7\" × 21'-5\"", "Dining area": "11'-7\" × 15'-0\"", "Puja room": "9'-0\" × 10'-10\"", "Dressing": "7'-2\" × 7'-7\"" },
  first: { "Master bedroom": "15'-0\" × 14'-6\"", "Daughter's room": "18'-9\" × 14'-3\"", "Guest bedroom": "12'-6\" × 16'-5\"", "Bedroom 4": "11'-7\" × 16'-2\"", "Kitchenette": "11'-7\" × 7'-2\"", "Lobby & informal sitting": "16'-1½\" × 29'-6\"", "Lift lobby": "6'-1\" × 5'-7\"", "Double-height cut-out": "11'-3\" × 9'-9\"", "Terrace garden": "9'-9½\" × 17'-0\"", "Covered verandah": "", "Toilet": "12'-1\" × 7'-10½\"" },
  second: { "Home theatre": "22'-6\" × 14'-6\"", "Luxury bathroom": "11'-3\" × 14'-1½\"", "Open garden": "15'-7½\" × 23'-4\"", "Bedroom": "18'-9\" × 14'-3\"", "Guest bedroom": "12'-6\" × 16'-5\"", "Lobby & informal sitting": "16'-2\" × 14'-0\"", "Lift & lift lobby": "5'-3\" × 5'-2\"", "Toilet": "12'-1\" × 7'-10½\"" }
};
const PLAN_SPOTS = {
  ground: [["Drawing room", 48.65, 77.41], ["Dining area", 26.71, 43.48], ["Kitchen", 26.53, 29.66], ["Puja room", 25.81, 79.91], ["Parents' bedroom", 64.26, 22.94], ["Guest bedroom", 72.74, 49.16], ["Lobby & informal sitting", 49.82, 54.1], ["Entrance foyer", 66.06, 83.85], ["Powder room", 82.04, 68.18], ["Lift", 75.92, 70.69], ["Staircase", 52.7, 62.52], ["Store", 40.43, 16.34], ["Dressing", 84.75, 17.57]],
  first: [["Master bedroom", 63.36, 23.27], ["Daughter's room", 49.01, 82.56], ["Guest bedroom", 72.38, 49.12], ["Bedroom 4", 22.93, 51.63], ["Kitchenette", 22.03, 32.83], ["Lobby & informal sitting", 48.38, 56.06], ["Lift lobby", 68.95, 72.58], ["Double-height cut-out", 54.6, 44.58], ["Terrace garden", 9.39, 68.11], ["Covered verandah", 28.88, 21.41], ["Toilet", 70.47, 82.73]],
  second: [["Home theatre", 72.56, 22.15], ["Luxury bathroom", 50.18, 23.12], ["Open garden", 17.92, 44.65], ["Bedroom", 48.92, 82.29], ["Guest bedroom", 72.74, 49.16], ["Lobby & informal sitting", 49.1, 59.19], ["Lift & lift lobby", 72.2, 72.37], ["Toilet", 70.47, 82.73]]
};

function setupPlanExplorers() {
  document.querySelectorAll("[data-plan]").forEach((root) => {
    const canvas = root.querySelector(".plan-canvas");
    const img = canvas.querySelector("img");
    const tip = root.querySelector(".spot-tip");
    const card = root.querySelector(".room-card");
    const list = root.querySelector(".room-list");
    const tabs = root.querySelectorAll("[data-floor]");
    const sheet = root.querySelector(".plan-sheet");
    const floorNames = { ground: "Ground floor", first: "First floor", second: "Second floor" };
    let floor = root.dataset.plan;

    function render() {
      canvas.querySelectorAll(".spot").forEach((s) => s.remove());
      if (list) list.innerHTML = "";
      PLAN_SPOTS[floor].forEach(([name, x, y], i) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "spot";
        b.style.left = x + "%"; b.style.top = y + "%";
        b.setAttribute("aria-label", name);
        b.dataset.i = i;
        canvas.appendChild(b);
        b.addEventListener("pointerenter", () => select(i, true));
        b.addEventListener("focus", () => select(i, true));
        b.addEventListener("click", () => select(i, true));
        b.addEventListener("pointerleave", () => tip && tip.classList.remove("on"));
        if (list) {
          const li = document.createElement("li");
          li.innerHTML = `<button type="button" data-i="${i}">${name}</button>`;
          li.firstChild.addEventListener("click", () => select(i, false));
          li.firstChild.addEventListener("pointerenter", () => select(i, false));
          list.appendChild(li);
        }
      });
      if (sheet) sheet.dataset.sheet = `Private Residence · ${floorNames[floor]}`;
      if (card) select(0, false);
    }

    function select(i, showTip) {
      const [name, x, y] = PLAN_SPOTS[floor][i];
      const dims = PLAN_DIMS[floor][name] || "";
      canvas.querySelectorAll(".spot").forEach((s) => s.classList.toggle("on", Number(s.dataset.i) === i));
      if (list) list.querySelectorAll("button").forEach((b) => b.classList.toggle("on", Number(b.dataset.i) === i));
      if (tip && showTip) {
        tip.innerHTML = `<strong>${name}</strong><span>${dims || floorNames[floor]}</span>`;
        placeTip(tip, x, y);
      }
      if (card) {
        card.innerHTML = `<span class="k">${floorNames[floor]} · Room ${String(i + 1).padStart(2, "0")} of ${PLAN_SPOTS[floor].length}</span>
          <h3>${name}</h3><div class="dims">${dims || "&nbsp;"}</div><p>${PLAN_NOTES[name] || ""}</p>`;
      }
    }

    tabs.forEach((t) => t.addEventListener("click", () => {
      floor = t.dataset.floor;
      tabs.forEach((x) => x.setAttribute("aria-selected", String(x === t)));
      if (hasGSAP && !reduceMotion) {
        gsap.to(canvas, { opacity: 0, y: 12, duration: 0.25, onComplete: () => {
          img.src = img.src.replace(/plan-\w+\.png/, `plan-${floor}.png`);
          img.alt = `${floorNames[floor]} plan of Private Residence`;
          render();
          gsap.to(canvas, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" });
        } });
      } else {
        img.src = img.src.replace(/plan-\w+\.png/, `plan-${floor}.png`);
        img.alt = `${floorNames[floor]} plan of Private Residence`;
        render();
      }
    }));
    render();
  });
}

/* Position a tooltip over a marker, flipping it so it never runs off the edge */
function placeTip(tip, x, y) {
  tip.style.left = x + "%";
  tip.style.top = y + "%";
  tip.dataset.align = x < 22 ? "left" : x > 78 ? "right" : "center";
  tip.dataset.below = y < 14 ? "1" : "0";
  tip.classList.add("on");
}

/* ---------------- Elevation material call-outs ---------------- */
function setupElevation() {
  const stage = document.querySelector(".elev-stage");
  if (!stage) return;
  const mark = stage.querySelector(".elev-mark");
  document.querySelectorAll("[data-elev]").forEach((chip) => {
    const [x, y] = chip.dataset.elev.split(",").map(Number);
    const on = () => {
      mark.style.left = x + "%"; mark.style.top = y + "%";
      mark.classList.add("on"); stage.classList.add("has-focus");
      document.querySelectorAll("[data-elev]").forEach((c) => c.classList.toggle("on", c === chip));
    };
    chip.addEventListener("pointerenter", on);
    chip.addEventListener("focus", on);
    chip.addEventListener("click", on);
  });
  stage.closest(".elev").addEventListener("pointerleave", () => { mark.classList.remove("on"); stage.classList.remove("has-focus"); });
}

/* ---------------- Drawing / render compare slider ---------------- */
function setupCompare() {
  document.querySelectorAll(".compare").forEach((c) => {
    const range = c.querySelector("input[type=range]");
    const set = (v) => c.style.setProperty("--pos", v + "%");
    range.addEventListener("input", () => set(range.value));
    set(range.value);
    // Render view switcher (front / side / corner)
    const views = document.querySelectorAll(`[data-compare-view="${c.id}"]`);
    views.forEach((btn) => btn.addEventListener("click", () => {
      const label = btn.textContent.trim();
      const top = c.querySelector(".top"), under = c.querySelector(".under");
      const md = btn.dataset.render.replace(/(\.\w+)$/, "-md$1");
      top.srcset = `${md} 900w, ${btn.dataset.render} 1600w`;
      top.src = btn.dataset.render;
      under.removeAttribute("srcset");
      under.src = btn.dataset.sketch;
      top.alt = `Render of Private Residence — ${label} view`;
      under.alt = `Pencil drawing of Private Residence — ${label} view`;
      views.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    }));
    // Gentle hint animation the first time it scrolls into view
    if (hasGSAP && !reduceMotion) {
      const o = { v: 50 };
      gsap.timeline({ scrollTrigger: { trigger: c, start: "top 70%" } })
        .to(o, { v: 30, duration: 0.8, ease: "power2.inOut", onUpdate: () => { set(o.v); range.value = o.v; } })
        .to(o, { v: 62, duration: 1, ease: "power2.inOut", onUpdate: () => { set(o.v); range.value = o.v; } })
        .to(o, { v: 50, duration: 0.8, ease: "power2.inOut", onUpdate: () => { set(o.v); range.value = o.v; } });
    }
  });
}

/* ---------------- Kitchen anatomy hotspots ---------------- */
function setupAnatomy() {
  const root = document.querySelector(".anatomy");
  if (!root) return;
  const canvas = root.querySelector(".plan-canvas");
  const buttons = root.querySelectorAll(".anatomy-list button");
  const tip = root.querySelector(".spot-tip");
  buttons.forEach((btn, i) => {
    const [x, y] = btn.dataset.at.split(",").map(Number);
    const spot = document.createElement("button");
    spot.type = "button"; spot.className = "spot";
    spot.style.left = x + "%"; spot.style.top = y + "%";
    spot.setAttribute("aria-label", btn.querySelector("strong").textContent);
    canvas.appendChild(spot);
    const on = () => {
      buttons.forEach((b) => b.classList.toggle("on", b === btn));
      canvas.querySelectorAll(".spot").forEach((s, k) => s.classList.toggle("on", k === i));
      tip.innerHTML = `<strong>${btn.querySelector("strong").textContent}</strong><span>${btn.querySelector(".k").textContent}</span>`;
      placeTip(tip, x, y);
    };
    btn.addEventListener("pointerenter", on); btn.addEventListener("focus", on); btn.addEventListener("click", on);
    spot.addEventListener("pointerenter", on); spot.addEventListener("click", on); spot.addEventListener("focus", on);
  });
  root.addEventListener("pointerleave", () => tip.classList.remove("on"));
}

/* ---------------- Material library ---------------- */
function setupMaterials() {
  const panel = document.querySelector(".mat-panel");
  if (!panel) return;
  const swatches = document.querySelectorAll(".swatch");
  const tex = panel.querySelector(".tex");
  const fields = { name: panel.querySelector("h3"), kind: panel.querySelector(".label"), desc: panel.querySelector(".desc"), use: panel.querySelector("[data-f=use]"), where: panel.querySelector("[data-f=where]"), care: panel.querySelector("[data-f=care]") };
  const whereRows = panel.querySelectorAll(".where-row");
  const preload = (s) => { if (s.dataset.img && !s._pre) { s._pre = new Image(); s._pre.src = s.dataset.img; } };
  swatches.forEach((s) => {
    s.addEventListener("pointerenter", () => preload(s));
    s.addEventListener("focus", () => preload(s));
  });
  swatches.forEach((s) => s.addEventListener("click", () => {
    swatches.forEach((x) => { x.classList.toggle("on", x === s); x.setAttribute("aria-pressed", String(x === s)); });
    const d = s.dataset;
    const show = () => {
      tex.innerHTML = d.img ? `<img src="${d.img}" alt="">` : `<div class="glass"></div>`;
      fields.name.textContent = d.name; fields.kind.textContent = d.kind; fields.desc.textContent = d.desc;
      fields.use.textContent = d.use; fields.where.textContent = d.where || ""; fields.care.textContent = d.care;
      whereRows.forEach((r) => { r.hidden = !d.where; });
    };
    if (hasGSAP && !reduceMotion) {
      gsap.killTweensOf(panel);
      gsap.to(panel, { opacity: 0, y: 10, duration: 0.2, onComplete: () => { show(); gsap.to(panel, { opacity: 1, y: 0, duration: 0.45, ease: "power3.out" }); } });
    } else show();
  }));
}

/* ---------------- Portfolio gallery: filters + lightbox ---------------- */
function setupGallery() {
  const gallery = document.querySelector(".gallery");
  if (!gallery) return;
  const items = [...gallery.querySelectorAll(".g-item")];
  const chips = document.querySelectorAll("[data-filter]");
  chips.forEach((c) => {
    const f = c.dataset.filter;
    const n = f === "all" ? items.length : items.filter((i) => i.dataset.cat.split(" ").includes(f)).length;
    c.insertAdjacentHTML("beforeend", `<span class="count">${n}</span>`);
    c.addEventListener("click", () => {
      chips.forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
      items.forEach((i) => i.classList.toggle("is-hidden", !(f === "all" || i.dataset.cat.split(" ").includes(f))));
      if (hasGSAP && !reduceMotion) gsap.fromTo(items.filter((i) => !i.classList.contains("is-hidden")), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out", stagger: 0.03 });
      if (hasGSAP) ScrollTrigger.refresh();
    });
  });

  const box = document.querySelector(".lightbox");
  if (!box) return;
  const bImg = box.querySelector("img"), bTitle = box.querySelector(".lb-cap strong"), bText = box.querySelector(".lb-cap span"), bCount = box.querySelector(".lb-count");
  let list = [], cur = 0, last = null;
  const show = (i) => {
    cur = (i + list.length) % list.length;
    const it = list[cur], im = it.querySelector("img");
    bImg.src = im.src; bImg.alt = im.alt;
    bTitle.textContent = it.dataset.title; bText.textContent = it.dataset.caption;
    bCount.textContent = `${String(cur + 1).padStart(2, "0")} / ${String(list.length).padStart(2, "0")}`;
  };
  const open = (it) => {
    list = items.filter((i) => !i.classList.contains("is-hidden"));
    last = it; show(list.indexOf(it));
    box.classList.add("is-open"); if (lenis) lenis.stop(); document.body.style.overflow = "hidden";
    box.querySelector(".lb-close").focus();
  };
  const close = () => { box.classList.remove("is-open"); if (lenis) lenis.start(); document.body.style.overflow = ""; if (last) last.focus(); };
  items.forEach((it) => it.addEventListener("click", () => open(it)));
  box.querySelector(".lb-close").addEventListener("click", close);
  box.querySelector(".lb-prev").addEventListener("click", () => show(cur - 1));
  box.querySelector(".lb-next").addEventListener("click", () => show(cur + 1));
  box.addEventListener("click", (e) => { if (e.target === box) close(); });
  document.addEventListener("keydown", (e) => {
    if (!box.classList.contains("is-open")) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowLeft") show(cur - 1);
    if (e.key === "ArrowRight") show(cur + 1);
  });
  let sx = null;
  box.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
  box.addEventListener("touchend", (e) => { if (sx === null) return; const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 50) show(cur + (d < 0 ? 1 : -1)); sx = null; });
}

/* ---------------- Contact: floor-by-floor planner + room-by-room 3D massing ---------------- */
/* ---------------- Footer title block ---------------- */
function setupFooter() {
  const d = new Date();
  document.querySelectorAll("[data-today]").forEach((el) => {
    el.textContent = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  });
  document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = d.getFullYear()));
}

/* ---------------- Filters: work cards and client project notes ---------------- */
function setupFilters() {
  const groups = [["[data-wfilter]", ".work-card", "cat"]];
  groups.forEach(([chipSel, itemSel, key]) => {
    const chips = document.querySelectorAll(chipSel);
    if (!chips.length) return;
    const items = [...document.querySelectorAll(itemSel)];
    const attr = chipSel.slice(6, -1);
    chips.forEach((c) => c.addEventListener("click", () => {
      const f = c.dataset[attr === "wfilter" ? "wfilter" : "pfilter"];
      chips.forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
      const shown = [];
      items.forEach((it) => {
        const on = f === "all" || (it.dataset[key] || "").split(" ").includes(f);
        it.classList.toggle("is-hidden", !on);
        if (on) shown.push(it);
      });
      if (hasGSAP && !reduceMotion) gsap.fromTo(shown, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out", stagger: 0.025 });
      if (hasGSAP) ScrollTrigger.refresh();
    }));
  });
}

/* ---------------- Client projects: grid of tiles, sector and status filters, and a side panel ---------------- */
function setupProjects() {
  const lists = [...document.querySelectorAll(".pfeatures")];
  if (!lists.length) return;
  const main = document.querySelector(".pfeatures[data-pnotes]");
  const shownEl = document.querySelector(".pf-shown b");
  const want = { sector: "all", status: "all" };

  if (main) {
    const items = [...main.querySelectorAll(".pfeature")];
    const apply = () => {
      const shown = items.filter((it) => {
        const on = (want.sector === "all" || it.dataset.sector === want.sector) && (want.status === "all" || it.dataset.status === want.status);
        it.classList.toggle("is-hidden", !on);
        return on;
      });
      if (shownEl) shownEl.textContent = shown.length;
      main.classList.toggle("is-empty", !shown.length);
      if (hasGSAP && !reduceMotion) gsap.fromTo(shown.slice(0, 12), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.45, ease: "power3.out", stagger: 0.03, clearProps: "transform,opacity" });
      if (hasGSAP) ScrollTrigger.refresh();
    };
    const wire = (sel, key) => {
      const chips = document.querySelectorAll(sel);
      chips.forEach((c) => c.addEventListener("click", () => {
        chips.forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
        want[key] = c.dataset[key === "sector" ? "pfilter" : "sfilter"];
        apply();
      }));
    };
    wire("[data-pfilter]", "sector");
    wire("[data-sfilter]", "status");
    const modes = document.querySelectorAll("[data-pmode]");
    const setMode = (m) => {
      lists.forEach((l) => { l.dataset.mode = m; });
      modes.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pmode === m)));
      try { localStorage.setItem("ds-pmode", m); } catch (e) { /* storage blocked */ }
      if (hasGSAP) ScrollTrigger.refresh();
    };
    modes.forEach((b) => b.addEventListener("click", () => setMode(b.dataset.pmode)));
    let saved = null;
    try { saved = localStorage.getItem("ds-pmode"); } catch (e) { saved = null; }
    if (saved === "list") setMode("list");
  }

  // the side panel shows one project in full; the article itself moves in and back out
  const panel = document.createElement("div");
  panel.className = "pdrawer";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-label", "Project");
  panel.innerHTML = `<div class="pd-shade"></div><div class="pd-sheet">
    <div class="pd-bar"><span class="pd-pos mono"></span>
      <div class="pd-nav"><button type="button" class="pd-prev" aria-label="Previous project"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button><button type="button" class="pd-next" aria-label="Next project"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4 6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button></div>
      <button type="button" class="pd-close" aria-label="Close"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4 4 16" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button>
    </div><div class="pd-body" data-lenis-prevent></div></div>`;
  document.body.appendChild(panel);
  const body = panel.querySelector(".pd-body"), pos = panel.querySelector(".pd-pos");
  let current = null, marker = null, opener = null;
  const put = (article) => {
    if (current) { marker.replaceWith(current); current.classList.remove("in-drawer"); }
    marker = document.createComment("pd");
    current = article;
    article.replaceWith(marker);
    article.classList.add("in-drawer");
    body.appendChild(article);
    body.scrollTop = 0;
    const list = marker.parentNode;
    const order = [...list.childNodes].filter((n) => n === marker || (n.nodeType === 1 && n.classList.contains("pfeature") && !n.classList.contains("is-hidden")));
    const i = order.indexOf(marker);
    pos.textContent = `${String(i + 1).padStart(2, "0")} / ${String(order.length).padStart(2, "0")}`;
    panel.querySelector(".pd-prev").disabled = i <= 0;
    panel.querySelector(".pd-next").disabled = i >= order.length - 1;
    panel._order = order; panel._i = i;
  };
  const open = (article, from) => {
    opener = from;
    put(article);
    panel.classList.add("is-open");
    document.documentElement.classList.add("pd-locked");
    if (lenis) lenis.stop();
    panel.querySelector(".pd-close").focus({ preventScroll: true });
  };
  const close = () => {
    if (!current) return;
    panel.classList.remove("is-open");
    document.documentElement.classList.remove("pd-locked");
    if (lenis) lenis.start();
    marker.replaceWith(current);
    current.classList.remove("in-drawer");
    const back = current.querySelector(".pf-open");
    current = null; marker = null;
    (back || opener)?.focus({ preventScroll: true });
  };
  const step = (d) => {
    if (!current) return;
    const order = panel._order, j = panel._i + d;
    if (j < 0 || j >= order.length) return;
    put(order[j]);
  };
  panel.querySelector(".pd-close").addEventListener("click", close);
  panel.querySelector(".pd-shade").addEventListener("click", close);
  panel.querySelector(".pd-prev").addEventListener("click", () => step(-1));
  panel.querySelector(".pd-next").addEventListener("click", () => step(1));
  document.addEventListener("keydown", (e) => {
    if (!panel.classList.contains("is-open") || document.querySelector(".cg-box.is-open")) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "ArrowRight") step(1);
    else trapFocus(panel, e);
  });
  lists.forEach((l) => l.addEventListener("click", (e) => {
    const b = e.target.closest(".pf-open");
    if (!b || l.dataset.mode !== "grid") return;
    open(b.closest(".pfeature"), b);
  }));
}

/* ---------------- Back to top, with a ring that fills as the page is read ---------------- */
function setupToTop() {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "to-top";
  b.setAttribute("aria-label", "Back to top");
  b.innerHTML = '<svg viewBox="0 0 44 44" aria-hidden="true"><circle class="tt-track" cx="22" cy="22" r="20"/><circle class="tt-fill" cx="22" cy="22" r="20" pathLength="100"/><path d="M22 29V15M16 21l6-6 6 6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  document.body.appendChild(b);
  const fill = b.querySelector(".tt-fill");
  let queued = false;
  const update = () => {
    queued = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    const y = scrollY;
    b.classList.toggle("is-on", y > innerHeight * 1.2);
    fill.style.strokeDashoffset = String(100 - Math.min(100, (y / Math.max(1, max)) * 100));
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  update();
  b.addEventListener("click", () => {
    if (lenis) lenis.scrollTo(0, { duration: 1.2 });
    else scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    const skip = document.getElementById("main");
    if (skip) setTimeout(() => skip.focus({ preventScroll: true }), 600);
  });
}

/* ---------------- Vaastu grid: pick a zone to read about it ---------------- */
function setupMandala() {
  const grid = document.querySelector(".mandala");
  if (!grid) return;
  const note = document.querySelector(".mandala-note");
  const cells = grid.querySelectorAll("button");
  const pick = (b) => {
    cells.forEach((c) => c.classList.toggle("on", c === b));
    const ico = b.querySelector(".vz-ico");
    note.innerHTML = `${ico ? ico.outerHTML : ""}<div><strong>${b.querySelector("strong").textContent} · ${b.querySelector(".mono").textContent}</strong><p>${b.dataset.note}</p>${b.dataset.el ? `<span class="mn-el">${b.dataset.el}</span>` : ""}</div>`;
  };
  cells.forEach((b) => { b.addEventListener("click", () => pick(b)); b.addEventListener("pointerenter", () => pick(b)); b.addEventListener("focus", () => pick(b)); });
  pick(cells[2] || cells[0]);
}

/* ?scrollto=<id> opens a page at a section (used for documentation screenshots) */
window.addEventListener("load", () => {
  const id = new URLSearchParams(location.search).get("scrollto");
  const el = id && document.getElementById(id);
  if (el) window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 70);
});

/* Closing call to action: the little house tilts towards the pointer */
document.querySelectorAll(".arch-orb").forEach((el) => {
  if (!finePointer || reduceMotion) return;
  el.addEventListener("pointermove", (e) => {
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--ry", (px * 26).toFixed(1) + "deg");
    el.style.setProperty("--rx", (-py * 20).toFixed(1) + "deg");
  });
  el.addEventListener("pointerleave", () => { el.style.setProperty("--ry", "0deg"); el.style.setProperty("--rx", "0deg"); });
});

/* ---------------- Client galleries: thumbnails swap the main photo; the main photo opens a viewer ---------------- */
(function setupClientGalleries() {
  const gals = document.querySelectorAll("[data-cgal]");
  if (!gals.length) return;
  let box = document.querySelector(".cg-box");
  if (!box) {
    box = document.createElement("div");
    box.className = "lightbox cg-box"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Project photos");
    box.innerHTML = `<span class="lb-count"></span>
      <button type="button" class="lb-close" aria-label="Close"><svg viewBox="0 0 20 20" width="20" height="20"><path d="M2 2l16 16M18 2L2 18" stroke="currentColor" stroke-width="1.5"/></svg></button>
      <button type="button" class="lb-prev" aria-label="Previous photo"><svg viewBox="0 0 20 20" width="20" height="20"><path d="M13 3l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button>
      <img alt=""><p class="lb-cap"><strong></strong><span></span></p>
      <button type="button" class="lb-next" aria-label="Next photo"><svg viewBox="0 0 20 20" width="20" height="20"><path d="M7 3l7 7-7 7" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button>`;
    document.body.appendChild(box);
  }
  const bImg = box.querySelector("img"), bTitle = box.querySelector(".lb-cap strong"), bText = box.querySelector(".lb-cap span"), bCount = box.querySelector(".lb-count");
  let list = [], caps = [], cur = 0, title = "", lastFocus = null;
  const pad = (n) => String(n).padStart(2, "0");
  const show = (i) => {
    cur = (i + list.length) % list.length;
    const cap = caps[cur] || "";
    bImg.src = list[cur]; bImg.alt = cap ? `${title}: ${cap}` : `${title}, photo ${cur + 1}`;
    bTitle.textContent = title; bText.textContent = cap ? `${cap} · photo ${cur + 1} of ${list.length}` : `Photo ${cur + 1} of ${list.length}`;
    bCount.textContent = `${pad(cur + 1)} / ${pad(list.length)}`;
  };
  const close = () => { box.classList.remove("is-open"); document.body.style.overflow = ""; if (lenis) lenis.start(); if (lastFocus) lastFocus.focus(); };
  box.querySelector(".lb-close").addEventListener("click", close);
  box.querySelector(".lb-prev").addEventListener("click", () => show(cur - 1));
  box.querySelector(".lb-next").addEventListener("click", () => show(cur + 1));
  box.addEventListener("click", (e) => { if (e.target === box) close(); });
  document.addEventListener("keydown", (e) => {
    if (!box.classList.contains("is-open")) return;
    if (e.key === "Escape") close(); else if (e.key === "ArrowLeft") show(cur - 1); else if (e.key === "ArrowRight") show(cur + 1); else trapFocus(box, e);
  });
  let sx = null;
  box.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
  box.addEventListener("touchend", (e) => { if (sx === null) return; const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 50) show(cur + (d < 0 ? 1 : -1)); sx = null; });

  gals.forEach((g) => {
    const main = g.querySelector(".pf-main"), mImg = main.querySelector("img"), count = main.querySelector(".pf-count");
    const thumbs = [...g.querySelectorAll(".pf-thumb")];
    const urls = thumbs.map((t) => t.dataset.full);
    const tcaps = thumbs.map((t) => t.dataset.cap || "");
    const capEl = main.querySelector(".pf-cap");
    let idx = 0;
    const select = (i) => {
      idx = i;
      thumbs.forEach((t, k) => { t.classList.toggle("on", k === i); t.setAttribute("aria-pressed", String(k === i)); });
      mImg.removeAttribute("srcset"); mImg.src = urls[i];
      if (tcaps[i]) mImg.alt = `${g.dataset.title}: ${tcaps[i]}`;
      if (capEl) capEl.textContent = tcaps[i];
      count.textContent = `${pad(i + 1)} / ${pad(urls.length)}`;
    };
    thumbs.forEach((t, k) => t.addEventListener("click", () => select(k)));
    main.addEventListener("click", () => {
      list = urls; caps = tcaps; title = g.dataset.title; lastFocus = main; show(idx);
      box.classList.add("is-open"); document.body.style.overflow = "hidden"; if (lenis) lenis.stop();
      box.querySelector(".lb-close").focus();
    });
  });
})();

/* ---------------- Contact map: the studio pin opens a card; "Explore" hands the map over ---------------- */
(function setupMapPin() {
  const map = document.querySelector("[data-map]");
  if (!map) return;
  const pin = map.querySelector(".map-pin"), btn = map.querySelector(".pin-btn"), frame = map.querySelector("iframe");
  const explore = map.querySelector(".map-explore"), back = map.querySelector(".map-back");
  const setOpen = (on) => { pin.classList.toggle("open", on); btn.setAttribute("aria-expanded", String(on)); };
  btn.addEventListener("click", (e) => { e.stopPropagation(); setOpen(!pin.classList.contains("open")); });
  map.querySelector(".map-cover").addEventListener("click", (e) => { if (!e.target.closest(".map-pin")) setOpen(false); });
  explore.addEventListener("click", () => { map.classList.add("exploring"); back.hidden = false; setOpen(false); });
  back.addEventListener("click", () => { frame.src = frame.src; map.classList.remove("exploring"); back.hidden = true; });
  // open the card once the map scrolls into view
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(([en]) => { if (en.isIntersecting) { setTimeout(() => setOpen(true), 1100); io.disconnect(); } }, { threshold: 0.6 });
    io.observe(map);
  }
})();

/* ---------------- Featured reel: one project at a time, full width ---------------- */
function setupReel() {
  const reel = document.querySelector("[data-reel]");
  if (!reel) return;
  const slides = [...reel.querySelectorAll(".reel-slide")];
  const k = reel.querySelector(".reel-k"), t = reel.querySelector(".reel-t"), go = reel.querySelector(".reel-go");
  const count = reel.querySelector(".reel-count b"), bar = reel.querySelector(".reel-bar i");
  const pad = (n) => String(n).padStart(2, "0");
  const DUR = 6000;
  let cur = 0, elapsed = 0, last = 0, paused = false, visible = false;
  const show = (i) => {
    cur = (i + slides.length) % slides.length;
    slides.forEach((sl, n) => sl.classList.toggle("on", n === cur));
    const sl = slides[cur];
    reel.classList.remove("cap-in"); void reel.offsetWidth; reel.classList.add("cap-in");
    k.textContent = sl.dataset.k; t.textContent = sl.dataset.t; go.href = sl.dataset.h;
    count.textContent = pad(cur + 1);
    elapsed = 0;
    if (bar) bar.style.transform = "scaleX(0)";
  };
  const tick = (now) => {
    requestAnimationFrame(tick);
    const dt = last ? now - last : 0; last = now;
    if (paused || !visible) return;
    elapsed += Math.min(dt, 100);
    if (bar) bar.style.transform = `scaleX(${Math.min(1, elapsed / DUR)})`;
    if (elapsed >= DUR) show(cur + 1);
  };
  reel.querySelector(".reel-prev").addEventListener("click", () => show(cur - 1));
  reel.querySelector(".reel-next").addEventListener("click", () => show(cur + 1));
  reel.addEventListener("pointerenter", () => { paused = true; });
  reel.addEventListener("pointerleave", () => { paused = false; });
  reel.addEventListener("focusin", () => { paused = true; });
  reel.addEventListener("focusout", () => { paused = false; });
  let sx = null;
  reel.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
  reel.addEventListener("touchend", (e) => { if (sx === null) return; const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 40) show(cur + (d < 0 ? 1 : -1)); sx = null; });
  if ("IntersectionObserver" in window) new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0.35 }).observe(reel);
  else visible = true;
  show(0);
  if (!reduceMotion) requestAnimationFrame(tick);
  // the next photo is fetched ahead so a change never shows an empty frame
  slides.forEach((sl) => { const im = sl.querySelector("img"); if (im) im.loading = "eager"; });
}
