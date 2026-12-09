/* ==========================================================================
   AUSTIS motion layer - tiny vanilla helper (no dependencies, ~2 KB).
   - Scroll reveal ONCE via IntersectionObserver (no scroll listeners).
   - Elements already inside the viewport at load are never hidden.
   - Does nothing (content simply stays visible) under prefers-reduced-motion,
     without IntersectionObserver, or if this file fails to load.
   Edit ONLY the CONFIG block per site.
   ========================================================================== */
(() => {
  "use strict";

  /* ------------------------------- CONFIG ------------------------------- */
  const CONFIG = {
    reveal: [
      ["#co-zajistime", "panel"],
      ["#spoluprace", "panel"],
      ["#vybrane-realizace .picked-head", "rise-sm"],
      ["#vybrane-realizace .picked-more", "fade"],
      [".sv-block .sv-head", "rise-sm"],
      [".sv-kinds-title", "rise-sm"],
      [".realizace-head", "rise-sm"],
      ["#done-title", "rise-sm"],
      [".about-intro-copy", "rise-sm"],
      [".trio > h2", "rise-sm"],
      [".career-band-copy", "rise-sm"],
      [".austis-sites", "rise-sm"],
      [".contact-detail-lead", "rise-sm"],
      [".contact-steps-section:not(#spoluprace)", "panel"],
      [".inquiry-after", "rise"],
      ["#osobni-udaje > *", "rise-sm"],
    ],
    stagger: [
      ["#vybrane-realizace .picked-grid", ".picked-card", "rise", 2],
      [".sv-points:not(.sv-kinds)", ":scope > .sv-point", "rise-sm", 1],
      [".sv-kinds", ":scope > .sv-point", "rise-sm", 3],
      [".realizace-list", ".realizace-card", "fade", 2],
      [".trio-grid", ":scope > *", "rise", 2],
      [".about-prose", ":scope > p", "rise-sm", 1],
      ["#spolecnost", ".about-teaser-copy, .about-teaser-career", "rise", 2],
      ["footer.site-footer", ":scope > .footer-cta, :scope > section", "rise-sm", 4],
    ],
    media: [
      ".picked-media",
      ".about-teaser-photo",
      ".realizace-media",
      ".about-intro-media",
      ".career-band-media",
      ".contact-hq",
    ],
    links: [".text-link", ".picked-all-link", ".contact-textlink", ".austis-sites-list a"],
    skip: [".hero", ".mobile-hero", ".footer-line", ".lightbox", ".site-search-overlay", ".scroll-nav-shell", ".contact-steps"],
  };
  /* ---------------------------------------------------------------------- */

  const STEPS = [0, 70, 130, 180, 220]; // ms, decaying: leading item first, the rest follow closer together
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  const q = (sel) => Array.from(document.querySelectorAll(sel));
  const skipped = (el) => CONFIG.skip.some((s) => el.closest(s));
  const nearViewport = (el) => {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight * 0.96;
  };

  /* ---- underline wipe: independent of IntersectionObserver / reduced motion (CSS gates it) ---- */
  function initLinks() {
    CONFIG.links.forEach((sel) =>
      q(sel).forEach((a) => {
        if (!(a instanceof HTMLAnchorElement) || skipped(a)) return;
        const cs = getComputedStyle(a);
        const hasBorder = parseFloat(cs.borderBottomWidth) >= 1 && cs.borderBottomStyle === "solid";
        const hasAfter = getComputedStyle(a, "::after").content !== "none";
        if (hasBorder && !hasAfter) a.setAttribute("data-m-link", "border");
      }),
    );
  }

  /* ---- scroll reveal ---- */
  function initReveal() {
    if (reduce.matches || !("IntersectionObserver" in window)) return;

    const targets = [];
    const mark = (el, kind, delay) => {
      if (!el || el.dataset.m || skipped(el)) return;
      el.dataset.m = kind;
      if (delay) el.style.setProperty("--m-delay", delay + "ms");
      if (!nearViewport(el)) {
        el.classList.add("m-pre");
        targets.push(el);
      }
    };

    CONFIG.reveal.forEach(([sel, kind]) => q(sel).forEach((el) => mark(el, kind || "rise", 0)));
    CONFIG.stagger.forEach(([box, child, kind, cols]) =>
      q(box).forEach((container) => {
        const n = cols || 3;
        Array.from(container.querySelectorAll(child)).forEach((el, i) => {
          /* delay restarts every visual row so a long grid never waits seconds */
          mark(el, kind || "rise", STEPS[Math.min(i % n, STEPS.length - 1)]);
        });
      }),
    );
    CONFIG.media.forEach((sel) =>
      q(sel).forEach((el) => {
        if (el.querySelector("img")) mark(el, "media", 0);
      }),
    );
    if (!targets.length) return;

    const done = (el) => {
      el.classList.remove("m-pre", "m-in");
      el.style.removeProperty("--m-delay");
    };

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          io.unobserve(el);
          el.classList.add("m-in");
          const delay = parseFloat(el.style.getPropertyValue("--m-delay")) || 0;
          /* clean up after the transition so hover transforms etc. are never overridden */
          window.setTimeout(() => done(el), delay + 1300);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.06 },
    );
    targets.forEach((el) => io.observe(el));

    /* If the user turns reduced motion on mid-session, show everything immediately */
    const reveal = () => targets.forEach((el) => done(el));
    if (reduce.addEventListener) reduce.addEventListener("change", (e) => e.matches && reveal());
    /* Back/forward cache restore: never come back to a half-hidden page */
    window.addEventListener("pageshow", (e) => e.persisted && reveal());
  }

  const init = () => {
    try {
      initLinks();
      initReveal();
    } catch (err) {
      /* never break the page */
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
