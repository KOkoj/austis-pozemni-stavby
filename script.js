(function () {
  const root = document.documentElement;
  const desktopShell = document.querySelector(".desktop-shell");
  const mobilePage = document.querySelector(".mobile-page");
  const designLines = Array.from(document.querySelectorAll(".artboard .line, .artboard .grid-line, .artboard .section-line, .artboard .footer-line"));
  const lineSections = Array.from(document.querySelectorAll(".project, .about"));
  const desktopMin = 1025;
  const designWidth = 1440;
  const maxDesktopWidth = 2200;
  // The 1440px artboard centers its content within ~180px side margins. Allowing the
  // scaled artboard to run this many px past the viewport (cropping only those decorative
  // outer margins, split across both sides) keeps body text readable on smaller laptops
  // instead of shrinking the whole design down to fit the full 1440px width.
  const widthCropAllowance = 260;
  // Allow the design to scale ABOVE 1 on roomy viewports so the (natively small) text
  // grows to a comfortable reading size. Capped so it never becomes oversized.
  const maxScale = 1.32;
  // Global ease-back so 100% browser zoom matches the preferred ~90% look.
  const comfortScale = 0.9;

  function updateScale() {
    const width = window.innerWidth;
    const isDesktop = width >= desktopMin;
    const layoutWidth = Math.min(width, maxDesktopWidth);
    let scale = 1;

    if (isDesktop) {
      const scaleByWidth = (layoutWidth + widthCropAllowance) / designWidth;
      scale = Math.min(scaleByWidth, maxScale) * comfortScale;
      scale = Math.min(Math.max(scale, 0.5), maxScale);
    }

    const next = scale.toFixed(5);
    if (root.style.getPropertyValue("--scale") !== next) {
      root.style.setProperty("--scale", next);
    }
    root.classList.add("is-layout-ready");
    desktopShell?.setAttribute("aria-hidden", String(!isDesktop));
    mobilePage?.setAttribute("aria-hidden", String(isDesktop));
    desktopShell?.toggleAttribute("inert", !isDesktop);
    mobilePage?.toggleAttribute("inert", isDesktop);
    window.requestAnimationFrame(fitHeroPanel);
  }

  function fitHeroPanel() {
    if (window.innerWidth < desktopMin) {
      if (root.style.getPropertyValue("--hero-panel-height")) {
        root.style.removeProperty("--hero-panel-height");
      }
      return;
    }
    const copy = desktopShell?.querySelector(".hero-copy");
    if (!copy) return;
    const scale = Number.parseFloat(getComputedStyle(root).getPropertyValue("--scale")) || 1;
    const artboardH = copy.getBoundingClientRect().height / scale;
    const next = Math.max(224, Math.ceil(artboardH + 0.5));
    const nextStr = `${next}px`;
    if (root.style.getPropertyValue("--hero-panel-height") !== nextStr) {
      root.style.setProperty("--hero-panel-height", nextStr);
    }
  }

  function setLineDirection(line) {
    const { width, height } = line.getBoundingClientRect();
    const isVertical = height > width;

    line.classList.toggle("is-vertical", isVertical);
    line.classList.toggle("is-horizontal", !isVertical);
  }

  function prepareDesignLines() {
    const heroEl = document.querySelector(".artboard .hero");

    // Track per-section stagger counters so each section's lines start from 0
    const sectionCounters = new Map();
    let heroIdx = 0;

    designLines.forEach((line) => {
      line.classList.add("design-line");
      setLineDirection(line);

      if (heroEl && heroEl.contains(line)) {
        // Hero lines: tight stagger, ordered by DOM position
        line.style.setProperty("--line-delay", `${heroIdx * 55}ms`);
        line.dataset.heroLine = "1";
        heroIdx++;
      } else {
        // Non-hero lines: stagger resets to 0 within each parent section / footer
        const sectionKey = line.closest("section, footer") ?? "root";
        const idx = sectionCounters.get(sectionKey) ?? 0;
        line.style.setProperty("--line-delay", `${idx * 75}ms`);
        sectionCounters.set(sectionKey, idx + 1);
      }
    });
  }

  function revealHeroLines() {
    const heroLines = designLines.filter((l) => l.dataset.heroLine === "1");

    // Double rAF: let the browser paint the initial hidden state before triggering transitions
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        heroLines.forEach((l) => l.classList.add("is-line-visible"));
      });
    });
  }

  function revealScrollLines() {
    const scrollLines = designLines.filter(
      (l) => l.dataset.heroLine !== "1" && !l.closest(".responsibility"),
    );
    const animatedItems = [...scrollLines, ...lineSections];

    if (!("IntersectionObserver" in window)) {
      animatedItems.forEach((item) => item.classList.add("is-line-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            return;
          }

          entry.target.classList.add("is-line-visible");
          observer.unobserve(entry.target);
        });
      },
      {
        rootMargin: "0px 0px -18% 0px",
        threshold: 0.08,
      },
    );

    animatedItems.forEach((item) => observer.observe(item));
  }

  const responsibilitySection = document.querySelector(".artboard .responsibility");
  const mobileResponsibilitySection = document.querySelector(".mobile-responsibility");
  const responsibilityLines = designLines.filter(
    (line) => line.dataset.heroLine !== "1" && line.closest(".responsibility"),
  );
  let desktopResponsibilityRevealed = false;
  let mobileResponsibilityRevealed = false;

  function revealDesktopResponsibility() {
    if (!responsibilitySection || desktopResponsibilityRevealed) {
      return;
    }

    desktopResponsibilityRevealed = true;
    responsibilitySection.classList.add("is-section-visible");

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        responsibilityLines.forEach((line) => line.classList.add("is-line-visible"));
      });
    });
  }

  function revealMobileResponsibility() {
    if (!mobileResponsibilitySection || mobileResponsibilityRevealed) {
      return;
    }

    mobileResponsibilityRevealed = true;
    mobileResponsibilitySection.classList.add("is-section-visible");
  }

  function initResponsibilityScrollReveal() {
    const sections = [
      { el: responsibilitySection, reveal: revealDesktopResponsibility },
      { el: mobileResponsibilitySection, reveal: revealMobileResponsibility },
    ].filter(({ el }) => el);

    if (!sections.length) {
      return;
    }

    sections.forEach(({ reveal }) => reveal());
  }

  function initContactStepsReveal() {
    const lists = Array.from(document.querySelectorAll("#spoluprace .contact-steps"));
    if (!lists.length) {
      return;
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function reveal(list) {
      list.classList.add("is-in-view");
    }

    if (reduceMotion || !("IntersectionObserver" in window)) {
      lists.forEach(reveal);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            return;
          }

          reveal(entry.target);
          observer.unobserve(entry.target);
        });
      },
      {
        threshold: 0.28,
        rootMargin: "0px 0px -8% 0px",
      },
    );

    lists.forEach((list) => observer.observe(list));
  }

  function initMidpageScrollReveal() {
    const targets = [
      document.querySelector(".artboard .services"),
      document.querySelector(".artboard .project"),
      document.querySelector(".artboard .about"),
      document.querySelector(".mobile-services"),
      document.querySelector(".mobile-project"),
      document.querySelector(".mobile-about"),
    ].filter(Boolean);

    if (!targets.length) {
      return;
    }

    function reveal(el) {
      el.classList.add("is-section-visible");
    }

    targets.forEach(reveal);
  }

  function asWebpSrc(src) {
    const value = String(src || "");
    if (/\.svg(\?.*)?$/i.test(value)) {
      return value;
    }
    return value.replace(/\.(png|jpe?g)(\?.*)?$/i, ".webp$2");
  }

  const bodyDataset = document.body?.dataset ?? {};
  const heroSlide = {
    src: bodyDataset.heroImage || "assets/photos/agrotechnology-park-liberec-4.webp",
    video: "",
    name: bodyDataset.heroName || "AUSTIS Pozemní stavby",
  };

  const referenceProjects = [
    {
      title: "Chata Seibert",
      type: "Rekreační stavba",
      description: "Rekonstrukce horské chaty v Krkonoších.",
      location: "Krkonoše",
      timeline: "2024 – 2025",
      status: null,
      detailHref: "projekty.html#seibert",
      leftImg: "assets/photos/seibertovy-vyhledy-3.webp",
      rightImg: "assets/photos/seibertovy-vyhledy-3.webp",
      rightAlt: "Chata Seibert",
    },
    {
      title: "Jahodárna Vraňany",
      type: "Zemědělský areál",
      description: "Výstavba provozních objektů a zázemí farmy.",
      location: "Vraňany",
      timeline: "2023 – 2024",
      status: null,
      detailHref: "projekty.html#vranany",
      leftImg: "assets/photos/jahodarna-vranany-3.webp",
      rightImg: "assets/photos/jahodarna-vranany-3.webp",
      rightAlt: "Jahodárna Vraňany",
    },
    {
      title: "Rodinný dům Roztoky",
      type: "Novostavba RD",
      description: "Novostavba rodinného domu na klíč.",
      location: "Roztoky",
      timeline: "2025 – 2026",
      status: "Probíhá",
      detailHref: "projekty.html#roztoky",
      leftImg: "assets/photos/rd-roztoky-1.webp",
      rightImg: "assets/photos/rd-roztoky-1.webp",
      rightAlt: "Rodinný dům Roztoky",
    },
    {
      title: "Novo Plaza",
      type: "Komerční development",
      description: "Komerční objekt v rámci developerského projektu.",
      location: "Praha",
      timeline: "2025 – 2026",
      status: "Probíhá",
      detailHref: "projekty.html#novodvorska",
      leftImg: "assets/photos/oc-novodvorska-2.webp",
      rightImg: "assets/photos/oc-novodvorska-2.webp",
      rightAlt: "OC Novodvorská Plaza",
    },
  ];

  const heroChoreoStages = [
    { name: "lines", at: 0.12 },
    { name: "header", at: 0.18 },
    { name: "label", at: 0.3 },
    { name: "copy", at: 0.36 },
    { name: "copy-detail", at: 0.48 },
    { name: "emphasis", at: 0.7 },
    { name: "settled", at: 0.9 },
  ];

  function applyHeroChoreoStage(section, stageName) {
    const className = `hero-stage-${stageName}`;

    if (section.classList.contains(className)) {
      return;
    }

    section.classList.add(className);
  }

  function syncHeroChoreo(section, currentTime, duration) {
    if (!Number.isFinite(duration) || duration <= 0) {
      return;
    }

    const progress = Math.min(currentTime / duration, 1);

    section.style.setProperty("--hero-t", currentTime.toFixed(3));
    section.style.setProperty("--hero-progress", progress.toFixed(4));

    heroChoreoStages.forEach(({ name, at }) => {
      if (progress >= at) {
        applyHeroChoreoStage(section, name);
      }
    });
  }

  function primeHeroChoreo(section, duration) {
    section.classList.add("hero-is-choreo");

    if (Number.isFinite(duration) && duration > 0) {
      section.style.setProperty("--hero-duration", `${duration.toFixed(3)}s`);
    }
  }

  function finishHeroChoreo(section, duration) {
    section.classList.add("hero-is-settled");
    syncHeroChoreo(section, duration, duration);
  }

  function nextPaint() {
    return new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });
  }

  function whenWindowLoaded() {
    if (document.readyState === "complete") {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      window.addEventListener("load", resolve, { once: true });
    });
  }

  function whenFontsReady() {
    if (document.fonts?.ready) {
      return document.fonts.ready.catch(() => {});
    }

    return Promise.resolve();
  }

  function whenImageReady(img) {
    if (!img) {
      return Promise.resolve();
    }

    if (img.complete && img.naturalWidth > 0) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      img.addEventListener("load", resolve, { once: true });
      img.addEventListener("error", resolve, { once: true });
    });
  }

  function whenVideoCanPlay(video, timeoutMs = 5000) {
    return new Promise((resolve) => {
      if (video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
        resolve(true);
        return;
      }

      let done = false;
      const finish = (ok) => {
        if (done) {
          return;
        }
        done = true;
        window.clearTimeout(timer);
        video.removeEventListener("canplay", onReady);
        video.removeEventListener("loadeddata", onReady);
        video.removeEventListener("error", onError);
        resolve(ok);
      };

      const onReady = () => finish(true);
      const onError = () => finish(false);
      const timer = window.setTimeout(() => finish(video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA), timeoutMs);

      video.addEventListener("canplay", onReady);
      video.addEventListener("loadeddata", onReady);
      video.addEventListener("error", onError);
    });
  }

  function whenVideoBuffered(video, timeoutMs = 10000) {
    return whenVideoCanPlay(video, timeoutMs);
  }

  function initHeroVideo(onHeroLinesReady) {
    const heroPairs = [
      {
        section: document.querySelector(".hero"),
        video: document.querySelector(".hero-bg-video"),
        still: document.querySelector(".hero-bg-still"),
      },
      {
        section: document.querySelector(".mobile-hero"),
        video: document.querySelector(".mobile-hero-video"),
        still: document.querySelector(".mobile-hero-still"),
      },
    ].filter(({ section, still }) => section && still);

    const isHome = document.body.classList.contains("home-page");
    const SESSION_KEY = "aps-hero-played";
    let hasPlayedHero = false;
    try {
      hasPlayedHero = window.sessionStorage.getItem(SESSION_KEY) === "1";
    } catch (e) {}

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const skipHeroChoreo = !isHome || prefersReducedMotion;
    if (isHome && !prefersReducedMotion) {
      try {
        window.sessionStorage.setItem(SESSION_KEY, "1");
      } catch (e) {}
    }
    const staticChoreoDuration = hasPlayedHero ? 2.05 : 2.35;
    const blendCrossfadeMs = 720;
    const blendLeadSeconds = blendCrossfadeMs / 1000;
    let heroLinesStarted = false;

    function getPlaybackDuration(duration) {
      if (!Number.isFinite(duration) || duration <= blendLeadSeconds) {
        return 5.085 - blendLeadSeconds;
      }

      return duration - blendLeadSeconds;
    }

    function shouldSettleAtTime(currentTime, duration) {
      return currentTime >= getPlaybackDuration(duration);
    }

    if (!heroPairs.length) {
      return;
    }

    function startHeroLines() {
      if (heroLinesStarted || prefersReducedMotion) {
        return;
      }

      heroLinesStarted = true;
      onHeroLinesReady?.();
    }

    function settleOnStill(video, still, section, stopChoreoLoop) {
      const duration = Number.isFinite(video.duration) ? video.duration : 5.085;

      stopChoreoLoop?.();
      section.style.setProperty("--hero-blend-ms", `${blendCrossfadeMs}ms`);

      requestAnimationFrame(() => {
        section.classList.add("hero-is-blending");
        still.classList.add("is-settled");
        video.classList.add("is-blending-out");
        finishHeroChoreo(section, duration);
      });

      window.setTimeout(() => {
        if (!video.paused) {
          video.pause();
        }

        section.classList.remove("hero-is-blending");
      }, blendCrossfadeMs);
    }

    function markHeroReady(section, video) {
      section.classList.add("hero-is-ready");
      if (video) {
        video.classList.add("is-active");
        if (Number.isFinite(video.duration)) {
          section.style.setProperty("--hero-duration", `${getPlaybackDuration(video.duration).toFixed(3)}s`);
        }
      }
    }

    async function waitForHeroAssets() {
      if (skipHeroChoreo) {
        return;
      }

      await nextPaint();
    }

    function attachHeroVideoSource(video) {
      if (video.getAttribute("src")) {
        return true;
      }

      const src = video.dataset.src || "";
      if (!src) {
        return false;
      }

      video.src = src;
      video.load();
      return true;
    }

    function setupHeroPlayback({ section, video, still }) {
      const isDesktopHero = section.classList.contains("hero");
      const wantsVideo =
        isDesktopHero &&
        video &&
        !prefersReducedMotion &&
        Boolean(video.dataset.src || video.getAttribute("src"));

      if (!wantsVideo) {
        return function startStaticHero() {
          const settleStatic = () => {
            still.classList.add("is-active", "is-settled");
            section.classList.add("hero-is-settled");
            heroChoreoStages.forEach(({ name }) => applyHeroChoreoStage(section, name));
            startHeroLines();
          };

          if (prefersReducedMotion || skipHeroChoreo) {
            settleStatic();
            return;
          }

          const duration = staticChoreoDuration;
          const showStill = () => still.classList.add("is-active");
          if (still.complete && still.naturalWidth > 0) {
            showStill();
          } else {
            still.addEventListener("load", showStill, { once: true });
            still.addEventListener("error", showStill, { once: true });
          }
          primeHeroChoreo(section, duration);

          let startedAt = null;
          const tick = (timestamp) => {
            if (startedAt === null) {
              startedAt = timestamp;
            }

            const elapsed = (timestamp - startedAt) / 1000;
            syncHeroChoreo(section, elapsed, duration);

            if (elapsed >= duration * 0.12) {
              startHeroLines();
            }

            if (elapsed >= duration) {
              still.classList.add("is-settled");
              finishHeroChoreo(section, duration);
              return;
            }

            requestAnimationFrame(tick);
          };

          requestAnimationFrame(tick);
        };
      }

      let settled = false;
      let choreoPrimed = false;
      let choreoLoopId = 0;

      const stopChoreoLoop = () => {
        if (choreoLoopId) {
          cancelAnimationFrame(choreoLoopId);
          choreoLoopId = 0;
        }
      };

      function runTimedChoreoFallback() {
        if (settled || choreoPrimed) {
          return;
        }

        const duration = Number.isFinite(video.duration) ? video.duration : 5.085;
        let startedAt = null;

        void beginChoreo();

        const tick = (timestamp) => {
          if (settled) {
            return;
          }

          if (startedAt === null) {
            startedAt = timestamp;
          }

          const elapsed = (timestamp - startedAt) / 1000;

          syncHeroChoreo(section, elapsed, duration);

          if (shouldSettleAtTime(elapsed, duration)) {
            trySettle();
            return;
          }

          choreoLoopId = requestAnimationFrame(tick);
        };

        choreoLoopId = requestAnimationFrame(tick);
      }

      async function beginChoreo() {
        if (choreoPrimed || settled) {
          return;
        }

        choreoPrimed = true;
        const duration = Number.isFinite(video.duration) ? video.duration : 5.085;

        await nextPaint();

        primeHeroChoreo(section, duration);
        applyHeroChoreoStage(section, "lines");
        startHeroLines();
      }

      function startChoreoLoop() {
        stopChoreoLoop();

        const tick = () => {
          if (settled || video.paused || video.ended) {
            return;
          }

          if (!Number.isFinite(video.duration)) {
            choreoLoopId = requestAnimationFrame(tick);
            return;
          }

          syncHeroChoreo(section, video.currentTime, video.duration);

          if (shouldSettleAtTime(video.currentTime, video.duration)) {
            trySettle();
            return;
          }

          choreoLoopId = requestAnimationFrame(tick);
        };

        choreoLoopId = requestAnimationFrame(tick);
      }

      function trySettle() {
        if (settled) {
          return;
        }

        settled = true;
        settleOnStill(video, still, section, stopChoreoLoop);
      }

      video.addEventListener("loadedmetadata", () => {
        if (Number.isFinite(video.duration)) {
          section.style.setProperty("--hero-duration", `${getPlaybackDuration(video.duration).toFixed(3)}s`);
        }
      });

      video.addEventListener(
        "playing",
        () => {
          still.classList.remove("is-active");
          void beginChoreo().then(startChoreoLoop);
        },
        { once: true },
      );

      video.addEventListener("ended", trySettle);

      return async function startPlayback() {
        // Keep the compressed still visible until the video actually plays.
        still.classList.add("is-active");
        attachHeroVideoSource(video);

        const ready = await whenVideoCanPlay(video, 4500);
        if (!ready) {
          still.classList.add("is-settled");
          section.classList.add("hero-is-settled");
          heroChoreoStages.forEach(({ name }) => applyHeroChoreoStage(section, name));
          startHeroLines();
          return;
        }

        video.pause();
        try {
          video.currentTime = 0;
        } catch (e) {
          /* ignore seek errors on early media */
        }

        await nextPaint();

        markHeroReady(section, video);

        const playPromise = video.play();

        if (playPromise?.catch) {
          await playPromise.catch(() => {
            still.classList.add("is-active");
            runTimedChoreoFallback();
          });
        }
      };
    }

    const starters = skipHeroChoreo ? [] : heroPairs.map((pair) => setupHeroPlayback(pair));

    void waitForHeroAssets().then(async () => {
      heroPairs.forEach(({ section, video, still }, index) => {
        if (skipHeroChoreo) {
          markHeroReady(section, video);
          still.classList.add("is-active", "is-settled");
          section.classList.add("hero-is-settled");
          heroChoreoStages.forEach(({ name }) => applyHeroChoreoStage(section, name));
          return;
        }

        section.classList.add("hero-is-ready");
        void starters[index]?.();
      });

      if (skipHeroChoreo) {
        onHeroLinesReady?.();
      }
    });
  }

  function parseHeroCycleSlides() {
    const current = {
      src: heroSlide.src,
      label: heroSlide.name,
    };
    const raw = (document.body?.dataset?.heroCycle || "").trim();

    if (!raw) {
      return [current];
    }

    let parsed = [];

    if (raw.startsWith("[")) {
      try {
        parsed = JSON.parse(raw);
      } catch (e) {
        parsed = [];
      }
    } else {
      parsed = raw.split(",").map((src) => ({ src: src.trim() }));
    }

    const slides = parsed
      .map((item) => {
        if (typeof item === "string") {
          return { src: asWebpSrc(item), label: current.label };
        }

        return {
          src: asWebpSrc(item.src || current.src),
          label: item.label || item.name || current.label,
          objectPosition: item.objectPosition || "",
          srcset: item.srcset || "",
          sizes: item.sizes || "",
          credit: item.credit || "",
        };
      })
      .filter((slide) => slide.src);

    if (!slides.length) {
      return [current];
    }

    if (slides[0].src !== current.src) {
      slides.unshift(current);
    }

    return slides;
  }

  function probeImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = src;
    });
  }

  function ensureZoomFrame(img) {
    if (!img) {
      return null;
    }

    if (img.parentElement?.classList.contains("hero-cycle-zoom")) {
      return img.parentElement;
    }

    const zoom = document.createElement("div");
    zoom.className = "hero-cycle-zoom";

    if (img.parentElement?.classList.contains("hero-zoom-frame")) {
      img.parentElement.appendChild(zoom);
      zoom.appendChild(img);
      return zoom;
    }

    const frame = document.createElement("div");
    frame.className = "hero-zoom-frame";
    img.parentNode.insertBefore(frame, img);
    zoom.appendChild(img);
    frame.appendChild(zoom);
    return zoom;
  }

  function restartKenBurns(el) {
    if (!el) {
      return;
    }

    el.classList.remove("is-ken");
    void el.offsetWidth;
    el.classList.add("is-ken");
  }

  function whenHeroSettled(onSettled) {
    const heroSection = document.querySelector(".hero, .mobile-hero");

    if (heroSection?.classList.contains("hero-is-settled")) {
      onSettled();
      return;
    }

    let started = false;
    const kickoff = () => {
      if (started) {
        return;
      }
      started = true;
      onSettled();
    };

    const settleObserver = new MutationObserver(() => {
      const settled = document.querySelector(".hero.hero-is-settled, .mobile-hero.hero-is-settled");
      if (settled) {
        settleObserver.disconnect();
        kickoff();
      }
    });

    document.querySelectorAll(".hero, .mobile-hero").forEach((el) => {
      settleObserver.observe(el, { attributes: true, attributeFilter: ["class"] });
    });

    window.setTimeout(() => {
      settleObserver.disconnect();
      if (document.querySelector(".hero.hero-is-settled, .mobile-hero.hero-is-settled")) {
        kickoff();
      }
    }, 6000);
  }

  // Rotating hero background: after the intro settles, a line above the address
  // badge fills left → right, then the still image crossfades and the label swaps.
  async function initHeroBackgroundCycle() {
    const rawCycle = (document.body?.dataset?.heroCycle || "").trim();
    /* Inner pages stay on a single still — no Ken Burns loop or progress bar. */
    if (!rawCycle) {
      return;
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const requested = parseHeroCycleSlides();
    const slides = [];
    const seen = new Set();

    for (const slide of requested) {
      if (seen.has(slide.src)) {
        continue;
      }

      const exists = await probeImage(slide.src);
      if (!exists) {
        continue;
      }

      seen.add(slide.src);
      slides.push(slide);
    }

    if (!slides.length) {
      slides.push({ src: heroSlide.src, label: heroSlide.name });
    }

    const fadeMs = 1200;
    const intervalMs = Math.max(
      fadeMs + 1800,
      parseInt(document.body.dataset.heroCycleInterval || "8000", 10) || 8000,
    );
    const canCycle = slides.length > 1;

    document.querySelectorAll(".hero, .mobile-hero").forEach((section) => {
      section.style.setProperty("--slide-hold", `${intervalMs}ms`);
    });

    let stillFrames = [];

    function attachZoomFrames() {
      document.querySelectorAll(".hero, .mobile-hero").forEach((section) => {
        section.classList.add("has-hero-zoom");
      });

      stillFrames = [
        ensureZoomFrame(document.querySelector(".hero-bg-still")),
        ensureZoomFrame(document.querySelector(".mobile-hero-still")),
      ].filter(Boolean);

      return stillFrames;
    }

    function ensureProgressTracks() {
      document.body.classList.add("has-hero-cycle");
      document.querySelectorAll(".slide-dots").forEach((badge) => {
        if (badge.querySelector(".slide-progress")) {
          return;
        }

        const track = document.createElement("span");
        track.className = "slide-progress";
        track.setAttribute("aria-hidden", "true");
        track.innerHTML = '<span class="slide-progress-bar"></span>';
        badge.prepend(track);
      });

      const tracks = Array.from(document.querySelectorAll(".slide-progress"));
      tracks.forEach((track) => {
        track.style.setProperty("--slide-hold", `${intervalMs}ms`);
      });
      return tracks;
    }

    function restartProgress(tracks) {
      tracks.forEach((track) => {
        track.classList.remove("is-running");
        void track.offsetWidth;
        track.classList.add("is-running");
      });
    }

    if (!canCycle) {
      const progressTracks = ensureProgressTracks();
      whenHeroSettled(() => {
        attachZoomFrames().forEach(restartKenBurns);
        restartProgress(progressTracks);
      });
      return;
    }

    document.body.style.setProperty("--hero-cycle-fade", `${fadeMs}ms`);
    const progressTracks = ensureProgressTracks();
    const labelEls = Array.from(document.querySelectorAll(".slide-label, .mobile-hero-label"));

    const targets = [
      { stack: ".hero-bg-stack", layerClass: "hero-cycle-layer" },
      { stack: ".mobile-hero-bg-stack", layerClass: "mobile-hero-cycle-layer" },
    ]
      .map(({ stack, layerClass }) => {
        const stackEl = document.querySelector(stack);

        if (!stackEl) {
          return null;
        }

        const still = stackEl.querySelector(".hero-bg-still, .mobile-hero-still");
        const zoom = ensureZoomFrame(still);

        if (!zoom) {
          return null;
        }

        const makeLayer = () => {
          const frame = document.createElement("div");
          frame.className = "hero-cycle-frame";
          const layer = document.createElement("img");
          layer.className = layerClass;
          layer.alt = "";
          layer.hidden = true;
          layer.setAttribute("aria-hidden", "true");
          layer.decoding = "async";
          frame.appendChild(layer);
          zoom.appendChild(frame);
          return { frame, layer };
        };

        return { stackEl, zoom, layers: [makeLayer(), makeLayer()], frontIdx: -1 };
      })
      .filter(Boolean);

    if (!targets.length) {
      whenHeroSettled(() => {
        attachZoomFrames().forEach(restartKenBurns);
      });
      return;
    }

    slides.forEach((slide) => {
      const preload = new Image();
      preload.src = slide.src;
    });

    let index = 0;
    let advancing = false;
    let loopTimer = 0;

    function setSlideLabel(text) {
      labelEls.forEach((el) => {
        if (el.textContent === text) {
          return;
        }

        el.classList.add("is-swapping");
        window.setTimeout(() => {
          el.textContent = text;
          el.classList.remove("is-swapping");
        }, 180);
      });
    }

    function setSlideCredit(credit) {
      document.querySelectorAll(".hero-photo-credit").forEach((el) => {
        if (!credit) {
          el.textContent = "";
          el.hidden = true;
          return;
        }
        el.textContent = credit;
        el.hidden = false;
      });
    }

    function stackIsVisible(stackEl) {
      return Boolean(stackEl?.getClientRects().length);
    }

    function waitForImage(img) {
      return new Promise((resolve) => {
        if (!img.getAttribute("src") || img.complete) {
          resolve();
          return;
        }

        const finish = () => {
          img.removeEventListener("load", finish);
          img.removeEventListener("error", finish);
          resolve();
        };

        img.addEventListener("load", finish);
        img.addEventListener("error", finish);

        if (img.complete) {
          finish();
        }
      });
    }

    async function decodeInto(layer, slide) {
      if (slide.objectPosition) {
        layer.style.objectPosition = slide.objectPosition;
      } else {
        layer.style.removeProperty("object-position");
      }

      if (slide.srcset) {
        layer.setAttribute("srcset", slide.srcset);
      } else {
        layer.removeAttribute("srcset");
      }
      if (slide.sizes) {
        layer.setAttribute("sizes", slide.sizes);
      } else {
        layer.removeAttribute("sizes");
      }

      if (layer.getAttribute("src") !== slide.src) {
        layer.src = slide.src;
      }

      layer.hidden = false;
      await waitForImage(layer);

      if (typeof layer.decode === "function" && layer.naturalWidth > 0) {
        try {
          await layer.decode();
        } catch (e) {
          /* fade in with the decoded bitmap if the browser already has it */
        }
      }
    }

    function prefetchSlide(slide) {
      targets.forEach((target) => {
        const backIdx = target.frontIdx === 0 ? 1 : 0;
        void decodeInto(target.layers[backIdx].layer, slide);
      });
    }

    async function advance() {
      if (advancing) {
        return;
      }

      advancing = true;
      const next = (index + 1) % slides.length;
      const slide = slides[next];

      await Promise.all(
        targets.map(async (target) => {
          const incomingIdx = target.frontIdx === 0 ? 1 : 0;
          const incoming = target.layers[incomingIdx];
          target.incomingIdx = incomingIdx;

          const ready = decodeInto(incoming.layer, slide);
          if (stackIsVisible(target.stackEl)) {
            await ready;
          }
        }),
      );

      targets.forEach((target) => {
        const incoming = target.layers[target.incomingIdx];
        const previous =
          target.frontIdx >= 0 ? target.layers[target.frontIdx] : null;

        incoming.frame.classList.remove("is-visible");
        incoming.frame.style.zIndex = "4";

        if (previous && previous !== incoming) {
          previous.frame.style.zIndex = "3";
        }
      });

      targets.forEach((target) => {
        void target.layers[target.incomingIdx].frame.offsetWidth;
      });

      targets.forEach((target) => {
        target.layers[target.incomingIdx].frame.classList.add("is-visible");
      });

      setSlideLabel(slide.label);
      setSlideCredit(slide.credit || "");

      window.setTimeout(() => {
        targets.forEach((target) => {
          const incoming = target.layers[target.incomingIdx];

          if (target.frontIdx >= 0 && target.frontIdx !== target.incomingIdx) {
            const previous = target.layers[target.frontIdx];
            previous.frame.style.transition = "none";
            previous.frame.classList.remove("is-visible");
            previous.frame.style.zIndex = "2";
            void previous.frame.offsetWidth;
            previous.frame.style.removeProperty("transition");
          }

          incoming.frame.style.zIndex = "3";
          target.frontIdx = target.incomingIdx;
        });

        index = next;
        advancing = false;
        prefetchSlide(slides[(next + 1) % slides.length]);
      }, fadeMs + 80);
    }

    function start() {
      attachZoomFrames();
      stillFrames.forEach(restartKenBurns);
      restartProgress(progressTracks);
      prefetchSlide(slides[1 % slides.length]);

      const tick = async () => {
        await advance();
        restartProgress(progressTracks);
        loopTimer = window.setTimeout(tick, intervalMs);
      };

      loopTimer = window.setTimeout(tick, intervalMs);
    }

    whenHeroSettled(start);
    window.addEventListener("pagehide", () => window.clearTimeout(loopTimer));
  }

  function prepareHeroDots() {
    const heroVideo = document.querySelector(".hero-bg-video");
    const heroStill = document.querySelector(".hero-bg-still");
    const mobileVideo = document.querySelector(".mobile-hero-video");
    const mobileStill = document.querySelector(".mobile-hero-still");
    let pendingReferenceIndex = null;

    // Mobile stays still-only for load speed. Desktop video is attached lazily.
    if (mobileVideo) {
      mobileVideo.removeAttribute("src");
      delete mobileVideo.dataset.src;
      mobileVideo.poster = heroSlide.src;
      mobileVideo.load();
    }

    if (mobileStill) {
      mobileStill.src = heroSlide.src;
    }

    if (heroVideo) {
      heroVideo.removeAttribute("src");
      if (heroSlide.video) {
        heroVideo.dataset.src = heroSlide.video;
      } else {
        delete heroVideo.dataset.src;
      }
      heroVideo.poster = heroSlide.src;
      heroVideo.preload = "none";
      heroVideo.setAttribute("aria-label", heroSlide.name);
    }

    if (heroStill) {
      heroStill.src = heroSlide.src;
      heroStill.alt = heroSlide.name;
    }

    document.querySelectorAll(".slide-label, .mobile-hero-label").forEach((el) => {
      el.textContent = heroSlide.name;
    });

    return {
      getActiveIndex: () => 0,
      queueReferenceIndex: (index) => {
        pendingReferenceIndex = index;
      },
      consumeReferenceIndex: () => {
        const index = pendingReferenceIndex;
        pendingReferenceIndex = null;
        return index;
      },
    };
  }

  function prepareReferenceCarousel(heroApi) {
    const projectSection = document.querySelector(".project");
    if (!projectSection && !document.querySelector(".mobile-project")) {
      return;
    }
    const mobileProjectSection = document.querySelector(".mobile-project");
    const leftImg = document.querySelector(".project-left-img");
    const rightImg = document.querySelector(".project-right-img");
    const projectCopy = document.querySelector(".project-copy");
    const projectTitle = document.querySelector("#project-title");
    const projectDesc = document.querySelector(".project-desc");
    const projectStatType = document.querySelector(".project-stat-type");
    const projectStatLocation = document.querySelector(".project-stat-location");
    const projectMore = document.querySelector(".project-more");
    const mobileTitle = document.querySelector("#mobile-project-title");
    const mobileDesc = document.querySelector(".mobile-project-desc");
    const mobileStatType = document.querySelector(".mobile-project-stat-type");
    const mobileStatLocation = document.querySelector(".mobile-project-stat-location");
    const mobileMore = document.querySelector(".mobile-project-more");
    const mobileProjectPhoto = document.querySelector(".mobile-project-photo");
    const referenceLinks = Array.from(document.querySelectorAll('a[href="#projekty"], a[href="#projekty-mobile"]'));
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let activeIndex = 0;
    let isUpdating = false;

    function buildTitle(project) {
      if (!project.status) {
        return project.title;
      }

      return `${project.title} <span class="project-status">${project.status}</span>`;
    }

    function applyProjectContent(project, index) {
      activeIndex = index;

      if (projectTitle) {
        projectTitle.innerHTML = buildTitle(project);
      }

      if (projectDesc) {
        projectDesc.textContent = project.description;
      }

      if (projectStatType) {
        projectStatType.textContent = project.type;
      }

      if (projectStatLocation) {
        projectStatLocation.textContent = project.location;
      }

      if (projectMore && project.detailHref) {
        projectMore.setAttribute("href", project.detailHref);
      }

      if (mobileTitle) {
        mobileTitle.innerHTML = buildTitle(project);
      }

      if (mobileDesc) {
        mobileDesc.textContent = project.description;
      }

      if (mobileStatType) {
        mobileStatType.textContent = project.type;
      }

      if (mobileStatLocation) {
        mobileStatLocation.textContent = project.location;
      }

      if (mobileMore && project.detailHref) {
        mobileMore.setAttribute("href", project.detailHref);
      }

      if (mobileProjectPhoto) {
        mobileProjectPhoto.src = project.rightImg;
        mobileProjectPhoto.alt = project.rightAlt || "";
      }
    }

    function swapImages(project, animate) {
      if (!leftImg || !rightImg) {
        return Promise.resolve();
      }

      if (!animate) {
        leftImg.src = project.leftImg;
        rightImg.src = project.rightImg;
        rightImg.alt = project.rightAlt;
        return Promise.resolve();
      }

      leftImg.classList.add("is-fading");
      rightImg.classList.add("is-fading");

      return new Promise((resolve) => {
        const preloadLeft = new Image();
        const preloadRight = new Image();
        let leftLoaded = false;
        let rightLoaded = false;

        function finishIfReady() {
          if (!leftLoaded || !rightLoaded) {
            return;
          }

          leftImg.src = project.leftImg;
          rightImg.src = project.rightImg;
          rightImg.alt = project.rightAlt;
          leftImg.classList.remove("is-fading");
          rightImg.classList.remove("is-fading");
          resolve();
        }

        preloadLeft.onload = () => {
          leftLoaded = true;
          finishIfReady();
        };

        preloadRight.onload = () => {
          rightLoaded = true;
          finishIfReady();
        };

        preloadLeft.src = project.leftImg;
        preloadRight.src = project.rightImg;
      });
    }

    function showReference(index, options = {}) {
      const project = referenceProjects[index];

      if (!project || index === activeIndex || isUpdating) {
        return;
      }

      isUpdating = true;
      projectCopy?.classList.add("is-updating");
      mobileProjectSection?.classList.add("is-updating");

      const animate = !prefersReducedMotion && options.animate !== false;

      swapImages(project, animate).then(() => {
        applyProjectContent(project, index);
        projectCopy?.classList.remove("is-updating");
        mobileProjectSection?.classList.remove("is-updating");
        isUpdating = false;
      });
    }

    referenceLinks.forEach((link) => {
      link.addEventListener("click", () => {
        heroApi?.queueReferenceIndex(heroApi.getActiveIndex());
      });
    });

    if ("IntersectionObserver" in window && projectSection) {
      const referenceObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) {
              return;
            }

            const queuedIndex = heroApi?.consumeReferenceIndex();

            if (typeof queuedIndex === "number" && queuedIndex !== activeIndex) {
              showReference(queuedIndex, { animate: false });
            }
          });
        },
        {
          threshold: 0.2,
        },
      );

      referenceObserver.observe(projectSection);
    }

    referenceProjects.forEach(({ leftImg: leftSrc, rightImg: rightSrc }) => {
      [leftSrc, rightSrc].forEach((src) => {
        const preload = new Image();
        preload.src = src;
      });
    });

    applyProjectContent(referenceProjects[0], 0);
  }

  function prepareNavState() {
    const navLinks = Array.from(document.querySelectorAll(".nav a[href^='#']"));
    const sectionMap = new Map(
      navLinks
        .map((link) => [link.hash.slice(1), link])
        .filter(([id]) => Boolean(id)),
    );
    const sections = Array.from(sectionMap.keys())
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    function setActiveNav(id) {
      navLinks.forEach((link) => {
        const isActive = link.hash === `#${id}`;

        link.classList.toggle("active", isActive);
        if (isActive) {
          link.setAttribute("aria-current", "page");
        } else {
          link.removeAttribute("aria-current");
        }
      });
    }

    navLinks.forEach((link) => {
      link.addEventListener("click", () => setActiveNav(link.hash.slice(1)));
    });

    if (!("IntersectionObserver" in window)) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

        if (visible?.target.id) {
          setActiveNav(visible.target.id);
        }
      },
      {
        rootMargin: "-28% 0px -58% 0px",
        threshold: [0.02, 0.15, 0.32],
      },
    );

    sections.forEach((section) => observer.observe(section));
  }

  // Desktop: fixed scroll nav appears once the page header leaves the viewport
  function initScrollNavShell() {
    const mq = window.matchMedia("(max-width: 1024px)");
    const observers = [];
    let resizeTimer = 0;

    const applyVisibility = (scrollNav, show) => {
      scrollNav.classList.toggle("is-visible", show);
      scrollNav.setAttribute("aria-hidden", String(!show));
      if (!show) {
        scrollNav.classList.remove("is-menu-open");
      }
    };

    const shouldShowScrollNav = (triggerEl, delayPx) => {
      if (window.scrollY <= 1) {
        return false;
      }

      const style = window.getComputedStyle(triggerEl);
      if (style.display === "none") {
        return false;
      }

      const rect = triggerEl.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        return false;
      }

      return rect.bottom <= -delayPx;
    };

    const bind = () => {
      observers.splice(0).forEach((observer) => observer.disconnect());

      const isMobile = mq.matches;
      const delayPx = isMobile ? 12 : Math.round(window.innerHeight * 0.45);
      const scrollNavConfigs = isMobile
        ? [
            { shell: ".home-scroll-nav", trigger: ".mobile-header" },
            { shell: ".subpage-scroll-nav", trigger: ".mobile-header" },
          ]
        : [
            { shell: ".home-scroll-nav", trigger: ".artboard .header" },
            { shell: ".subpage-scroll-nav", trigger: ".subpage-header-outer" },
          ];

      document.querySelectorAll(".scroll-nav-shell").forEach((shell) => {
        applyVisibility(shell, false);
      });

      scrollNavConfigs.forEach(({ shell, trigger }) => {
        const scrollNav = document.querySelector(shell);
        const triggerEl = document.querySelector(trigger);

        if (!scrollNav || !triggerEl) {
          return;
        }

        applyVisibility(scrollNav, shouldShowScrollNav(triggerEl, delayPx));

        const observer = new IntersectionObserver(
          () => {
            applyVisibility(scrollNav, shouldShowScrollNav(triggerEl, delayPx));
          },
          {
            threshold: 0,
            rootMargin: `${delayPx}px 0px 0px 0px`,
          },
        );

        observer.observe(triggerEl);
        observers.push(observer);
      });
    };

    bind();

    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", bind);
    } else if (typeof mq.addListener === "function") {
      mq.addListener(bind);
    }

    window.addEventListener(
      "resize",
      () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(bind, 80);
      },
      { passive: true },
    );
  }

  function initInquiryHashScroll() {
    const target = document.getElementById("poptavka-form");
    if (!target) {
      return;
    }

    const scrollToForm = (behavior = "smooth") => {
      target.scrollIntoView({ behavior, block: "start" });
    };

    const focusForm = () => {
      const delay = document.documentElement.classList.contains("hero-precommit") ? 0 : 180;
      window.setTimeout(() => scrollToForm(delay ? "smooth" : "auto"), delay);
    };

    if (window.location.hash === "#poptavka-form") {
      focusForm();
    }

    window.addEventListener("hashchange", () => {
      if (window.location.hash === "#poptavka-form") {
        scrollToForm("smooth");
      }
    });

    document.querySelectorAll('a[href="#poptavka-form"], a[href*="#poptavka-form"]').forEach((link) => {
      link.addEventListener("click", (event) => {
        const href = link.getAttribute("href") || "";
        const isSamePage =
          href === "#poptavka-form" ||
          (href.endsWith("#poptavka-form") && link.pathname === window.location.pathname);

        if (isSamePage) {
          event.preventDefault();
          history.pushState(null, "", "#poptavka-form");
          scrollToForm("smooth");
        }
      });
    });
  }

  function initServicePrefill() {
    const select = document.getElementById("typ-realizace") || document.getElementById("service");
    if (!select) {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const requested = params.get("typ") || params.get("service");
    if (!requested) {
      return;
    }

    const mapped = {
      "generalni-dodavka": "",
      "pozemni-stavby": "novostavba",
      rekonstrukce: "rekonstrukce",
      novostavba: "novostavba",
    };
    const value = Object.prototype.hasOwnProperty.call(mapped, requested) ? mapped[requested] : requested;
    if (!value) {
      return;
    }

    const option = Array.from(select.options).find((item) => item.value === value);
    if (option) {
      select.value = value;
    }
  }

  function syncDropdownActive(dd) {
    const menu = dd.querySelector(".austis-dd-menu");
    if (!menu) {
      return;
    }
    const active = menu.querySelector(".is-active") || menu.querySelector('[aria-selected="true"]');
    if (active) {
      if (!active.id) {
        active.id = menu.id + "-" + (active.getAttribute("data-value") || "opt");
      }
      menu.setAttribute("aria-activedescendant", active.id);
    } else {
      menu.removeAttribute("aria-activedescendant");
    }
  }

  function closeAustisDropdown(dd) {
    dd.classList.remove("is-open");
    const toggle = dd.querySelector(".austis-dd-toggle");
    const menu = dd.querySelector(".austis-dd-menu");
    if (toggle) {
      toggle.setAttribute("aria-expanded", "false");
    }
    if (menu) {
      menu.hidden = true;
      menu.removeAttribute("aria-activedescendant");
    }
  }

  function openAustisDropdown(dd) {
    document.querySelectorAll(".austis-dd.is-open").forEach((open) => {
      if (open !== dd) {
        closeAustisDropdown(open);
      }
    });
    dd.classList.add("is-open");
    const toggle = dd.querySelector(".austis-dd-toggle");
    const menu = dd.querySelector(".austis-dd-menu");
    if (toggle) {
      toggle.setAttribute("aria-expanded", "true");
    }
    if (menu) {
      menu.hidden = false;
      menu.setAttribute("tabindex", "-1");
      const selected = menu.querySelector('[aria-selected="true"]') || menu.querySelector("[role='option']");
      menu.querySelectorAll("[role='option']").forEach((el) => {
        el.classList.toggle("is-active", el === selected);
      });
      syncDropdownActive(dd);
      menu.focus();
    }
  }

  function setDropdownValue(dd, value, label) {
    const text = dd.querySelector(".austis-dd-text");
    const menu = dd.querySelector(".austis-dd-menu");
    if (text) {
      text.textContent = label;
    }
    menu?.querySelectorAll("[role='option']").forEach((opt) => {
      const on = opt.getAttribute("data-value") === value;
      opt.setAttribute("aria-selected", on ? "true" : "false");
      opt.classList.toggle("is-active", on);
    });
    const selectId = dd.getAttribute("data-dd-select");
    if (selectId) {
      const native = document.getElementById(selectId);
      if (native) {
        native.value = value;
        native.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
    dd.dispatchEvent(new CustomEvent("austis-dd-change", { bubbles: true, detail: { value, label } }));
  }

  function initAustisDropdowns() {
    const dropdowns = Array.from(document.querySelectorAll("[data-dd]"));
    if (!dropdowns.length) {
      return;
    }

    dropdowns.forEach((dd, index) => {
      const toggle = dd.querySelector(".austis-dd-toggle");
      const menu = dd.querySelector(".austis-dd-menu");
      if (!toggle || !menu) {
        return;
      }

      if (!menu.id) {
        menu.id = "austis-dd-menu-" + (dd.getAttribute("data-dd") || "m") + "-" + index;
      }
      toggle.setAttribute("aria-controls", menu.id);
      menu.querySelectorAll("[role='option']").forEach((opt, optIndex) => {
        if (!opt.id) {
          opt.id = menu.id + "-opt-" + optIndex;
        }
      });

      const options = () => Array.from(menu.querySelectorAll("[role='option']"));

      function move(delta) {
        const items = options();
        if (!items.length) {
          return;
        }
        let i = items.findIndex((el) => el.classList.contains("is-active"));
        i = (i + delta + items.length) % items.length;
        items.forEach((el) => el.classList.remove("is-active"));
        items[i].classList.add("is-active");
        syncDropdownActive(dd);
      }

      toggle.addEventListener("click", (event) => {
        event.preventDefault();
        if (dd.classList.contains("is-open")) {
          closeAustisDropdown(dd);
        } else {
          openAustisDropdown(dd);
        }
      });

      toggle.addEventListener("keydown", (event) => {
        if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openAustisDropdown(dd);
        }
      });

      menu.addEventListener("click", (event) => {
        const opt = event.target.closest("[role='option']");
        if (!opt) {
          return;
        }
        setDropdownValue(dd, opt.getAttribute("data-value") || "", opt.textContent.trim());
        closeAustisDropdown(dd);
        toggle.focus();
      });

      menu.addEventListener("keydown", (event) => {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          move(1);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          move(-1);
        } else if (event.key === "Home") {
          event.preventDefault();
          const items = options();
          items.forEach((el) => el.classList.remove("is-active"));
          items[0]?.classList.add("is-active");
        } else if (event.key === "End") {
          event.preventDefault();
          const items = options();
          items.forEach((el) => el.classList.remove("is-active"));
          items[items.length - 1]?.classList.add("is-active");
        } else if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          const active = menu.querySelector(".is-active") || menu.querySelector('[aria-selected="true"]');
          if (active) {
            setDropdownValue(dd, active.getAttribute("data-value") || "", active.textContent.trim());
          }
          closeAustisDropdown(dd);
          toggle.focus();
        } else if (event.key === "Escape") {
          event.preventDefault();
          closeAustisDropdown(dd);
          toggle.focus();
        }
      });
    });

    document.addEventListener("click", (event) => {
      dropdowns.forEach((dd) => {
        if (!dd.contains(event.target)) {
          closeAustisDropdown(dd);
        }
      });
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        dropdowns.forEach((dd) => closeAustisDropdown(dd));
      }
    });
  }

  function initInquirySelects() {
    const form = document.querySelector(".inquiry-form");
    if (!form) {
      return;
    }

    form.querySelectorAll("select").forEach((select) => {
      if (select.closest(".austis-dd")) {
        return;
      }
      const dd = document.createElement("div");
      dd.className = "austis-dd austis-dd-field";
      dd.setAttribute("data-dd", "select");
      dd.setAttribute("data-dd-select", select.id);
      const current = select.options[select.selectedIndex];
      const label = current ? current.textContent : "";
      const items = Array.from(select.options)
        .map((opt) => {
          const selected = opt.selected ? ' aria-selected="true"' : ' aria-selected="false"';
          return `<li role="option" data-value="${opt.value.replace(/"/g, "&quot;")}"${selected}>${opt.textContent}</li>`;
        })
        .join("");
      dd.innerHTML =
        `<button type="button" class="austis-dd-toggle" aria-haspopup="listbox" aria-expanded="false" aria-label="${select.previousElementSibling?.textContent?.trim() || "Vyberte"}">` +
        `<span class="austis-dd-text">${label}</span>` +
        `<svg class="austis-dd-caret" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="butt" stroke-linejoin="miter" stroke-miterlimit="8"><path d="M6 9l6 6 6-6"/></svg>` +
        `</button><ul class="austis-dd-menu" role="listbox" hidden>${items}</ul>`;
      select.classList.add("austis-native-select");
      select.setAttribute("tabindex", "-1");
      select.setAttribute("aria-hidden", "true");
      select.after(dd);
    });
  }

  function initRealizaceFilters() {
    const toolbar = document.querySelector(".realizace-toolbar");
    if (!toolbar) {
      return;
    }

    const cards = Array.from(document.querySelectorAll(".realizace-card[data-type]"));
    const lists = Array.from(document.querySelectorAll(".realizace-list"));
    const groups = Array.from(document.querySelectorAll(".realizace-group"));
    const countEl = toolbar.querySelector(".realizace-result-count");
    const filterDd = toolbar.querySelector('[data-dd="filter"]');
    const sortDd = toolbar.querySelector('[data-dd="sort"]');
    let filter = "all";
    let sort = "newest";

    function countLabel(n) {
      if (n === 1) {
        return "1 projekt";
      }
      if (n >= 2 && n <= 4) {
        return n + " projekty";
      }
      return n + " projektů";
    }

    function apply() {
      cards.forEach((card) => {
        const match = filter === "all" || card.dataset.type === filter;
        card.hidden = !match;
        card.style.display = match ? "" : "none";
      });

      lists.forEach((list) => {
        const items = Array.from(list.querySelectorAll(".realizace-card"));
        items.sort((a, b) => {
          const yearA = Number(a.dataset.year || 0);
          const yearB = Number(b.dataset.year || 0);
          return sort === "newest" ? yearB - yearA : yearA - yearB;
        });
        items.forEach((card) => list.appendChild(card));
      });

      groups.forEach((group) => {
        if (group.querySelector(".realizace-toolbar")) {
          group.hidden = false;
          return;
        }
        const visible = Array.from(group.querySelectorAll(".realizace-card")).some(
          (card) => !card.hidden
        );
        group.hidden = !visible;
      });

      if (countEl) {
        const n = cards.filter((card) => !card.hidden).length;
        countEl.textContent = countLabel(n);
      }
    }

    filterDd?.addEventListener("austis-dd-change", (event) => {
      filter = event.detail.value;
      apply();
    });
    sortDd?.addEventListener("austis-dd-change", (event) => {
      sort = event.detail.value;
      apply();
    });

    apply();
  }

  function initLightbox() {
    const galleries = Array.from(new Set([
      ...document.querySelectorAll(".realizace-card"),
      ...document.querySelectorAll("[data-lightbox]"),
    ]));
    const lightbox = document.getElementById("lightbox");

    if (!galleries.length || !lightbox) {
      return;
    }

    const imgEl = lightbox.querySelector(".lightbox-img");
    const captionEl = lightbox.querySelector(".lightbox-caption");
    const vizEl = lightbox.querySelector(".lightbox-viz");
    const counterEl = lightbox.querySelector(".lightbox-counter");
    const prevBtn = lightbox.querySelector("[data-lightbox-prev]");
    const nextBtn = lightbox.querySelector("[data-lightbox-next]");
    const closeEls = Array.from(lightbox.querySelectorAll("[data-lightbox-close]"));

    let currentShots = [];
    let currentIndex = 0;
    let lastFocused = null;
    let touchStartX = 0;

    function parseGallery(el) {
      const raw = el.getAttribute("data-gallery");
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length) {
            return parsed.map((shot) => ({
              src: shot.src || shot.full || "",
              alt: shot.alt || "",
              caption: shot.caption || shot.alt || "",
              w: Number(shot.w) || 0,
              h: Number(shot.h) || 0,
              viz: Boolean(shot.viz),
            })).filter((shot) => shot.src);
          }
        } catch (error) {
          /* fall through to DOM shots */
        }
      }

      const fromCard = el.querySelector(".realizace-media:not(.is-placeholder) img");
      if (fromCard?.getAttribute("src")) {
        return [{
          src: fromCard.getAttribute("src"),
          alt: fromCard.getAttribute("alt") || "",
          caption: fromCard.getAttribute("alt") || "",
          w: Number(fromCard.getAttribute("width")) || 0,
          h: Number(fromCard.getAttribute("height")) || 0,
        }];
      }

      return Array.from(el.querySelectorAll(".ref-shot")).map((shot) => {
        const img = shot.querySelector("img");
        return {
          src: shot.dataset.full || img?.getAttribute("src") || "",
          alt: img?.getAttribute("alt") || "",
          caption: img?.getAttribute("alt") || "",
          w: Number(shot.dataset.w || img?.getAttribute("width")) || 0,
          h: Number(shot.dataset.h || img?.getAttribute("height")) || 0,
        };
      }).filter((shot) => shot.src);
    }

    function fillInfo(card) {
      const titleEl = lightbox.querySelector(".lightbox-title");
      const descEl = lightbox.querySelector(".lightbox-desc");
      const metaEl = lightbox.querySelector(".lightbox-meta");
      if (titleEl) titleEl.textContent = card?.querySelector(".realizace-title")?.textContent?.trim() || "";
      if (descEl) descEl.textContent = card?.querySelector(".realizace-desc")?.textContent?.trim() || "";
      if (metaEl) {
        metaEl.replaceChildren();
        card?.querySelectorAll(".realizace-meta > div").forEach((row) => {
          const dt = row.querySelector("dt")?.textContent?.trim();
          const dd = row.querySelector("dd")?.textContent?.trim();
          if (!dt && !dd) return;
          const item = document.createElement("div");
          item.textContent = dt && dd ? `${dt}: ${dd}` : (dd || dt);
          metaEl.appendChild(item);
        });
      }
      lightbox.classList.toggle("is-text", !currentShots.length);
      lightbox.setAttribute("aria-label", titleEl?.textContent ? `Detail: ${titleEl.textContent}` : "Detail realizace");
    }

    function render() {
      const shot = currentShots[currentIndex];
      const multiple = currentShots.length > 1;
      lightbox.classList.toggle("is-text", !currentShots.length);
      if (prevBtn) prevBtn.hidden = !multiple;
      if (nextBtn) nextBtn.hidden = !multiple;
      if (counterEl) {
        counterEl.hidden = !multiple;
        counterEl.textContent = multiple ? `${currentIndex + 1} / ${currentShots.length}` : "";
      }
      if (!shot) {
        imgEl.removeAttribute("src");
        imgEl.hidden = true;
        if (captionEl) captionEl.textContent = "";
        return;
      }

      imgEl.hidden = false;
      imgEl.setAttribute("src", shot.src);
      imgEl.setAttribute("alt", shot.alt || "");
      if (captionEl) {
        captionEl.textContent = shot.caption || shot.alt || "";
        captionEl.hidden = !captionEl.textContent;
      }
      if (vizEl) vizEl.hidden = !shot.viz;
      imgEl.style.setProperty("--native-w", shot.w ? `${shot.w}px` : "100%");
      imgEl.style.setProperty("--native-h", shot.h ? `${shot.h}px` : "calc(100vh - 168px)");
    }

    function step(delta) {
      if (!currentShots.length) {
        return;
      }

      currentIndex = (currentIndex + delta + currentShots.length) % currentShots.length;
      render();
    }

    function open(shots, index, card) {
      currentShots = (shots || []).filter((shot) => shot && shot.src);
      if (!currentShots.length) {
        return;
      }
      currentIndex = Math.min(Math.max(Number(index) || 0, 0), currentShots.length - 1);
      lastFocused = document.activeElement;
      fillInfo(card);
      render();
      document.body.appendChild(lightbox);
      document.body.classList.add("lightbox-open");
      document.documentElement.classList.add("lightbox-open");
      syncPageScrollLock();

      try {
        if (typeof lightbox.showModal === "function") {
          if (!lightbox.open) lightbox.showModal();
        } else {
          lightbox.classList.add("is-open");
        }
      } catch (error) {
        lightbox.classList.add("is-open");
      }

      const closeBtn = lightbox.querySelector(".lightbox-close");
      const focusTarget = currentShots.length > 1 && nextBtn && !nextBtn.hidden ? nextBtn : closeBtn;
      try {
        focusTarget?.focus({ preventScroll: true });
      } catch (error) {
        /* keep the dialog usable even if focus cannot move */
      }
    }

    function finishClose() {
      lightbox.classList.remove("is-open", "is-text");
      document.body.classList.remove("lightbox-open");
      document.documentElement.classList.remove("lightbox-open");
      try {
        syncPageScrollLock();
      } catch (error) {
        document.body.style.overflow = "";
        document.documentElement.style.overflow = "";
      }
      imgEl.removeAttribute("src");
      imgEl.hidden = true;
      if (captionEl) captionEl.textContent = "";

      const restore = lastFocused;
      lastFocused = null;
      try {
        restore?.focus?.({ preventScroll: true });
      } catch (error) {
        /* page remains usable */
      }
    }

    function requestClose(event) {
      event?.preventDefault?.();
      event?.stopPropagation?.();
      try {
        if (lightbox.open) lightbox.close();
      } catch (error) {
        /* still unlock below */
      }
      finishClose();
    }

    galleries.forEach((gallery) => {
      const shots = parseGallery(gallery);
      if (!shots.length) {
        gallery.classList.add("is-static");
        gallery.removeAttribute("data-lightbox");
        gallery.removeAttribute("role");
        gallery.removeAttribute("tabindex");
        gallery.removeAttribute("aria-label");
        return;
      }
      if (!gallery.getAttribute("aria-label")) {
        const title = gallery.querySelector(".realizace-title")?.textContent?.trim();
        if (title) gallery.setAttribute("aria-label", `${title} – otevřít galerii`);
      }
      if (!gallery.hasAttribute("tabindex")) gallery.setAttribute("tabindex", "0");
      if (!gallery.getAttribute("role")) gallery.setAttribute("role", "button");

      const opener = () => open(shots, 0, gallery);
      gallery.addEventListener("click", (event) => {
        if (event.target.closest("a, button")) {
          return;
        }
        opener();
      });
      gallery.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          opener();
        }
      });
    });

    prevBtn?.addEventListener("click", () => step(-1));
    nextBtn?.addEventListener("click", () => step(1));
    closeEls.forEach((el) => el.addEventListener("click", requestClose));
    lightbox.addEventListener("close", finishClose);
    lightbox.addEventListener("cancel", requestClose);
    lightbox.addEventListener("click", (event) => {
      const onChrome = event.target === lightbox
        || event.target.classList?.contains("lightbox-backdrop")
        || event.target.closest("[data-lightbox-close]");
      if (onChrome) requestClose(event);
    });
    imgEl.addEventListener("error", () => {
      imgEl.hidden = true;
    });
    lightbox.addEventListener("touchstart", (event) => {
      touchStartX = event.changedTouches[0]?.clientX || 0;
    }, { passive: true });
    lightbox.addEventListener("touchend", (event) => {
      const endX = event.changedTouches[0]?.clientX || 0;
      const delta = endX - touchStartX;
      if (Math.abs(delta) < 48) {
        return;
      }
      step(delta < 0 ? 1 : -1);
    }, { passive: true });

    document.addEventListener("keydown", (event) => {
      const isShown = lightbox.open || lightbox.classList.contains("is-open");

      if (!isShown) {
        return;
      }

      if (event.key === "Escape") {
        requestClose();
        return;
      }

      if (event.key === "ArrowLeft") {
        step(-1);
      } else if (event.key === "ArrowRight") {
        step(1);
      }
    });
  }


  function foldSearchText(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  const siteSearchIndex = [
    { title: "Domov", hint: "Generální dodávky novostaveb a rekonstrukcí", href: "index.html", keywords: "domov domu homepage uvod novostavby rekonstrukce" },
    { title: "Realizace staveb", hint: "Generální dodávka a pozemní stavby", href: "sluzby.html", keywords: "sluzby realizace staveb dodavka rekonstrukce" },
    { title: "Generální dodávka", hint: "Novostavby a rekonstrukce", href: "sluzby.html#generalni-dodavka", keywords: "generalni dodavka smlouva" },
    { title: "Pozemní stavby", hint: "Novostavby a rekonstrukce", href: "sluzby.html#pozemni-stavby", keywords: "novostavba pozemni rekonstrukce" },
    { title: "Reference", hint: "Dokončené i právě realizované stavby", href: "projekty.html", keywords: "realizace reference seibert vranany liberec botanicka roztoky prodlouzena" },
    { title: "Vybrané realizace", hint: "Chata Seibert, Prodloužená, Vraňany, Liberec", href: "index.html#vybrane-realizace", keywords: "vybrane realizace" },
    { title: "Bytový dům Prodloužená", hint: "Praha – Velká Chuchle — v realizaci", href: "projekty.html#prodlouzena", keywords: "prodlouzena bytovy dum chuchle" },
    { title: "Chata Seibert", hint: "Pec pod Sněžkou — v realizaci", href: "projekty.html#seibert", keywords: "seibert chata pec snezka" },
    { title: "Rodinný dům Roztoky", hint: "Novostavba rodinného domu", href: "projekty.html#roztoky", keywords: "roztoky rodinny dum" },
    { title: "Parkoviště Mělník", hint: "Mělník", href: "projekty.html#melnik", keywords: "melnik parkoviste" },
    { title: "OC Rokycanská", hint: "Plzeň", href: "projekty.html#rokycanska", keywords: "rokycanska plzen oc" },
    { title: "Retail Park Příbram", hint: "Úpravy dispozic, fasád a střech", href: "projekty.html#pribram", keywords: "pribram retail park" },
    { title: "T-Mobile rekonstrukce střechy a teras", hint: "Praha", href: "projekty.html#tmobile-strecha", keywords: "tmobile strecha terasy" },
    { title: "Agrotechnology park Liberec", hint: "Haly A, B a C v Liberci – Doubí", href: "projekty.html#liberec", keywords: "liberec agrotechnology hala park doubí" },
    { title: "Rodinný dům Kostelec nad Černými lesy", hint: "Kostelec nad Černými lesy", href: "projekty.html#kostelec", keywords: "kostelec rodinny dum" },
    { title: "OC Bondy", hint: "Mladá Boleslav", href: "projekty.html#bondy", keywords: "bondy oc mlada boleslav" },
    { title: "T-Mobile úpravy venkovních ploch", hint: "Praha 4", href: "projekty.html#tmobile-plochy", keywords: "tmobile plochy" },
    { title: "OC Novodvorská Plaza", hint: "Rekonstrukce obchodního centra", href: "projekty.html#novodvorska", keywords: "novodvorska plaza oc praha" },
    { title: "OC Olympia Teplice", hint: "Teplice", href: "projekty.html#olympia-teplice", keywords: "olympia teplice" },
    { title: "Jahodárna Vraňany", hint: "Polyfunkční objekt s prodejnou a kavárnou", href: "projekty.html#vranany", keywords: "vranany farma hanc jahodarna" },
    { title: "Jižní vstup do Botanické zahrady", hint: "Praha 7", href: "projekty.html#botanicka", keywords: "botanicka zahrada vstup" },
    { title: "Bytový dům U Vinice", hint: "Praha 7", href: "projekty.html#vinice", keywords: "vinice bytovy dum" },
    { title: "T-Mobile opravy střechy a teras", hint: "Praha 4", href: "projekty.html#tmobile-opravy", keywords: "tmobile opravy strecha" },
    { title: "OC Olympia Mladá Boleslav", hint: "Mladá Boleslav", href: "projekty.html#olympia-mb", keywords: "olympia mlada boleslav" },
    { title: "Rodinný dům Nebušice", hint: "Praha 6", href: "projekty.html#nebusice", keywords: "nebusice rodinny dum" },
    { title: "Lidl Aš", hint: "Aš, Karlovarský kraj", href: "projekty.html#lidl-as", keywords: "lidl as" },
    { title: "Lidl Chodov", hint: "Chodov, Karlovarský kraj", href: "projekty.html#lidl-chodov", keywords: "lidl chodov" },
    { title: "Mostní konstrukce Radějovice Babice", hint: "Radějovice – Babice", href: "projekty.html#radejovice", keywords: "radejovice babice most" },
    { title: "O společnosti", hint: "Skupina AUSTIS", href: "o-spolecnosti.html", keywords: "spolecnost skupina austis zázemí" },
    { title: "Kariéra", hint: "info@austis.cz", href: "o-spolecnosti.html#kariera", keywords: "kariera prace pozice stavbyvedouci info@austis.cz" },
    { title: "Kontakt", hint: "zakazky@austis.cz", href: "kontakt.html", keywords: "adresa telefon email slivenec zakazky" },
    { title: "Poptat spolupráci", hint: "Formulář poptávky", href: "poptavka.html#poptavka-form", keywords: "poptavka formular nabidka" },
  ].map((item) => ({ ...item, haystack: foldSearchText(`${item.title} ${item.hint} ${item.keywords}`) }));

  const searchFavorites = [
    { title: "Realizace staveb", hint: "Generální dodávka a pozemní stavby", href: "sluzby.html" },
    { title: "Reference", hint: "Dokončené i probíhající stavby", href: "projekty.html" },
    { title: "O společnosti", hint: "Skupina AUSTIS", href: "o-spolecnosti.html" },
    { title: "Kontakt", hint: "zakazky@austis.cz", href: "kontakt.html" },
    { title: "Poptat spolupráci", hint: "Formulář poptávky", href: "poptavka.html#poptavka-form" },
  ];

  function escapeSearchHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function highlightSearchMatch(text, needle) {
    const source = String(text || "");
    if (!needle) {
      return escapeSearchHtml(source);
    }

    const foldedNeedle = foldSearchText(needle).replace(/ /g, "");
    if (!foldedNeedle) {
      return escapeSearchHtml(source);
    }

    let folded = "";
    const map = [];
    for (let i = 0; i < source.length; i += 1) {
      const piece = source[i]
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      for (let p = 0; p < piece.length; p += 1) {
        if (/[a-z0-9]/.test(piece[p])) {
          folded += piece[p];
          map.push(i);
        }
      }
    }

    const startFolded = folded.indexOf(foldedNeedle);
    if (startFolded < 0) {
      return escapeSearchHtml(source);
    }

    const start = map[startFolded];
    const end = map[startFolded + foldedNeedle.length - 1] + 1;
    return (
      escapeSearchHtml(source.slice(0, start)) +
      `<mark>${escapeSearchHtml(source.slice(start, end))}</mark>` +
      escapeSearchHtml(source.slice(end))
    );
  }

  function initSiteSearch() {
    const toggles = Array.from(document.querySelectorAll(".hero-search-toggle"));
    if (!toggles.length) {
      return;
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const closeMs = reduceMotion ? 0 : 220;

    const overlay = document.createElement("div");
    overlay.id = "site-search-overlay";
    overlay.className = "site-search-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "site-search-title");
    overlay.setAttribute("aria-hidden", "true");
    overlay.setAttribute("data-lenis-prevent", "");
    overlay.innerHTML =
      '<div class="site-search-backdrop" data-search-close="true"></div>' +
      '<div class="site-search-panel">' +
      '<form class="site-search-form" role="search">' +
      '<h2 id="site-search-title" class="visually-hidden">Hledat na webu</h2>' +
      '<label class="site-search-field">' +
      '<span class="hero-search-ico" aria-hidden="true"></span>' +
      '<input id="site-search-input" type="search" name="q" placeholder="Hledat…" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="Hledat na webu" aria-autocomplete="list" aria-controls="site-search-list" />' +
      "</label>" +
      '<div class="site-search-results" id="site-search-results">' +
      '<p class="site-search-kicker">Oblíbené</p>' +
      '<div class="site-search-list" id="site-search-list" role="listbox" aria-label="Výsledky hledání"></div>' +
      "</div>" +
      "</form>" +
      '<button type="button" class="site-search-close" data-search-close="true" aria-label="Zavřít hledání">' +
      '<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="butt" stroke-linejoin="miter" stroke-miterlimit="8"><path d="M5 5l14 14M19 5L5 19"/></svg>' +
      "</button>" +
      "</div>";
    document.body.appendChild(overlay);

    const form = overlay.querySelector(".site-search-form");
    const input = overlay.querySelector("#site-search-input");
    const panel = overlay.querySelector(".site-search-results");
    const list = overlay.querySelector(".site-search-list");
    const kicker = overlay.querySelector(".site-search-kicker");
    let lastFocus = null;
    let activeIndex = -1;
    let visibleItems = [];
    let lockedScrollY = 0;
    let closeTimer = 0;
    let openFrame = 0;

    const isVisible = () => overlay.classList.contains("is-open") || overlay.classList.contains("is-closing");

    const getFocusable = () =>
      Array.from(
        overlay.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), textarea, select, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => {
        if (el.hasAttribute("hidden") || el.closest("[hidden]")) {
          return false;
        }
        const style = window.getComputedStyle(el);
        return style.display !== "none" && style.visibility !== "hidden";
      });

    const setExpanded = (open) => {
      toggles.forEach((btn) => btn.setAttribute("aria-expanded", open ? "true" : "false"));
    };

    const setPageInert = (inert) => {
      Array.from(document.body.children).forEach((el) => {
        if (el === overlay || el.tagName === "SCRIPT") {
          return;
        }
        if (inert) {
          el.setAttribute("inert", "");
        } else {
          el.removeAttribute("inert");
        }
      });
    };

    const resultLinks = () => Array.from(list.querySelectorAll(".hero-search-result"));

    const highlight = () => {
      const links = resultLinks();
      links.forEach((el, index) => {
        const on = index === activeIndex;
        el.classList.toggle("is-active", on);
        if (on) {
          el.id = el.id || `search-opt-${index}`;
          input.setAttribute("aria-activedescendant", el.id);
        }
      });
      if (activeIndex < 0) {
        input.removeAttribute("aria-activedescendant");
      } else {
        links[activeIndex]?.scrollIntoView({ block: "nearest" });
      }
    };

    const renderItems = (items, needle, heading) => {
      visibleItems = items;
      activeIndex = items.length ? 0 : -1;
      kicker.hidden = !heading;
      kicker.textContent = heading || "";
      panel.hidden = false;

      if (!items.length) {
        list.innerHTML =
          '<div class="hero-search-empty"><strong>Nic nenalezeno</strong><span>Zkuste jiné slovo, třeba liberec, realizace nebo poptávka.</span></div>';
        input.removeAttribute("aria-activedescendant");
        return;
      }

      list.innerHTML = items
        .map((item, index) => {
          const title = highlightSearchMatch(item.title, needle);
          const hint = highlightSearchMatch(item.hint, needle);
          const extra = item.external ? ' target="_blank" rel="noopener"' : "";
          return `<a class="hero-search-result" id="search-opt-${index}" role="option" href="${item.href}"${extra}><strong>${title}</strong><span>${hint}</span></a>`;
        })
        .join("");
      highlight();
    };

    const render = (query) => {
      const needle = foldSearchText(query);
      const compact = needle.replace(/ /g, "");

      if (compact.length < 2) {
        renderItems(searchFavorites, "", "Oblíbené");
        return;
      }

      const matches = siteSearchIndex.filter((item) => item.haystack.includes(needle)).slice(0, 5);
      renderItems(matches, needle, "");
    };

    const finishClose = () => {
      overlay.classList.remove("is-closing");
      overlay.setAttribute("aria-hidden", "true");
      document.body.classList.remove("search-overlay-open");
      document.body.style.top = "";
      window.scrollTo(0, lockedScrollY);
      setExpanded(false);
      setPageInert(false);
      input.value = "";
      renderItems(searchFavorites, "", "Oblíbené");
      syncPageScrollLock();
      if (lastFocus && typeof lastFocus.focus === "function") {
        lastFocus.focus();
      }
    };

    const close = () => {
      if (!overlay.classList.contains("is-open")) {
        return;
      }
      window.clearTimeout(closeTimer);
      overlay.classList.remove("is-open");
      overlay.classList.add("is-closing");
      overlay.setAttribute("aria-hidden", "true");
      closeTimer = window.setTimeout(finishClose, closeMs);
    };

    const open = (from) => {
      if (overlay.classList.contains("is-open")) {
        return;
      }
      window.clearTimeout(closeTimer);
      lastFocus = from || document.activeElement;
      if (document.body.classList.contains("mobile-menu-open")) {
        document.querySelectorAll(".mobile-menu-toggle").forEach((toggle) => {
          if (toggle.getAttribute("aria-expanded") === "true") {
            toggle.click();
          }
        });
      }
      lockedScrollY = window.scrollY;
      document.body.style.top = `-${lockedScrollY}px`;
      overlay.classList.remove("is-closing");
      overlay.setAttribute("aria-hidden", "false");
      document.body.classList.add("search-overlay-open");
      setExpanded(true);
      setPageInert(true);
      input.value = "";
      renderItems(searchFavorites, "", "Oblíbené");
      syncPageScrollLock();
      window.cancelAnimationFrame(openFrame);
      openFrame = window.requestAnimationFrame(() => {
        void overlay.offsetWidth;
        overlay.classList.add("is-open");
        input.focus();
      });
    };

    const goToActive = () => {
      const links = resultLinks();
      const target = links[activeIndex] || links[0];
      if (target) {
        target.click();
      }
    };

    toggles.forEach((btn) => {
      btn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (overlay.classList.contains("is-open")) {
          close();
        } else {
          open(btn);
        }
      });
    });

    overlay.querySelectorAll("[data-search-close]").forEach((el) => {
      el.addEventListener("click", (event) => {
        event.preventDefault();
        close();
      });
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (visibleItems.length) {
        goToActive();
      }
    });

    input.addEventListener("input", () => {
      render(input.value);
    });

    document.addEventListener("keydown", (event) => {
      if (!isVisible() || overlay.classList.contains("is-closing")) {
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }

      if (event.key === "Tab") {
        const nodes = getFocusable();
        if (!nodes.length) {
          event.preventDefault();
          input.focus();
          return;
        }
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
        return;
      }

      if (!visibleItems.length) {
        return;
      }

      if (event.key === "ArrowDown") {
        event.preventDefault();
        activeIndex = (activeIndex + 1) % visibleItems.length;
        highlight();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        activeIndex = (activeIndex - 1 + visibleItems.length) % visibleItems.length;
        highlight();
      } else if (event.key === "Enter" && document.activeElement === input) {
        event.preventDefault();
        goToActive();
      }
    });
  }

  let lenis = null;

  function initSmoothScroll() {
    if (typeof Lenis !== "function") return;
    lenis = new Lenis({
      autoRaf: true,
      lerp: 0.1,
      smoothWheel: true,
      syncTouch: false,
      allowNestedScroll: true,
      stopInertiaOnNavigate: true,
    });
    window.austisLenis = lenis;
    document.addEventListener("click", onSmoothAnchorClick, true);
  }

  function syncPageScrollLock() {
    if (!lenis) return;
    const locked =
      document.body.classList.contains("lightbox-open") ||
      document.body.classList.contains("mobile-menu-open") ||
      document.body.classList.contains("search-overlay-open");
    if (locked) lenis.stop();
    else lenis.start();
  }

  function onSmoothAnchorClick(event) {
    if (!lenis || event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
    let url;
    try { url = new URL(link.href, window.location.href); } catch { return; }
    if (url.origin !== window.location.origin || url.pathname !== window.location.pathname || !url.hash) return;
    const id = decodeURIComponent(url.hash.slice(1));
    const target = id ? document.getElementById(id) : null;
    if (id && !target) return;
    event.preventDefault();
    if (window.location.hash !== url.hash) history.pushState(null, "", url.hash);
    if (document.body.classList.contains("mobile-menu-open")) lenis.start();
    lenis.scrollTo(target || 0);
  }

  function initMobileMenu() {
    const header = document.querySelector(".mobile-header");
    const panel = document.querySelector("#mobile-nav-panel");
    const toggles = [...document.querySelectorAll(".mobile-menu-toggle")];
    if (!panel || !toggles.length) return;
    panel.setAttribute("aria-hidden", "true");
    panel.setAttribute("inert", "");
    const setOpen = (open) => {
      header?.classList.toggle("is-menu-open", open);
      document.querySelectorAll(".scroll-nav-shell").forEach((shell) => {
        shell.classList.toggle("is-menu-open", open && shell.classList.contains("is-visible"));
      });
      panel.classList.toggle("is-open", open);
      panel.toggleAttribute("inert", !open);
      panel.setAttribute("aria-hidden", open ? "false" : "true");
      document.body.classList.toggle("mobile-menu-open", open);
      syncPageScrollLock();
      toggles.forEach((toggle) => {
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        toggle.setAttribute("aria-label", open ? "Zavřít menu" : "Otevřít menu");
      });
      if (open) {
        panel.querySelector("a")?.focus({ preventScroll: true });
      }
    };
    toggles.forEach((toggle) => {
      toggle.addEventListener("click", (event) => {
        event.preventDefault();
        setOpen(!panel.classList.contains("is-open"));
      });
    });
    panel.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setOpen(false)));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setOpen(false);
    });
  }

  function initCopyIds() {
    document.querySelectorAll("[data-copy]").forEach((btn) => {
      const original = btn.textContent;
      btn.addEventListener("click", async () => {
        const value = btn.getAttribute("data-copy") || "";
        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(value);
          } else {
            const input = document.createElement("input");
            input.value = value;
            document.body.appendChild(input);
            input.select();
            document.execCommand("copy");
            input.remove();
          }
          btn.textContent = "Zkopírováno";
          btn.classList.add("is-copied");
          window.setTimeout(() => {
            btn.textContent = original;
            btn.classList.remove("is-copied");
          }, 1800);
        } catch (error) {
          btn.textContent = value;
        }
      });
    });
  }

  function initInquiryForm() {
    const form = document.querySelector(".inquiry-form");
    if (!form) return;
    const status = form.querySelector(".inquiry-status");
    const steps = Array.from(form.querySelectorAll(".inquiry-step"));
    const navItems = Array.from(form.querySelectorAll(".inquiry-steps li"));
    const nextBtn = form.querySelector("[data-inquiry-next]");
    const backBtn = form.querySelector("[data-inquiry-back]");
    const submitBtn = form.querySelector(".inquiry-submit-btn");
    const stepButtons = Array.from(form.querySelectorAll("[data-step-target]"));
    const isMulti = form.classList.contains("is-multistep") && steps.length > 1;
    let current = 1;

    const showStatus = (kind, message) => {
      if (!status) return;
      status.hidden = false;
      status.classList.toggle("is-success", kind === "success");
      status.classList.toggle("is-error", kind === "error");
      status.classList.toggle("is-notice", kind === "notice");
      status.textContent = message;
      status.scrollIntoView({ block: "start", behavior: "smooth" });
    };

    const clearInvalid = () => {
      form.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));
      form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    };

    const markInvalid = (field) => {
      field?.closest(".inquiry-field, .inquiry-consent")?.classList.add("is-invalid");
      field?.setAttribute("aria-invalid", "true");
    };

    const focusFirstInvalid = () => {
      const first = form.querySelector(".is-invalid input, .is-invalid textarea, .is-invalid select");
      first?.focus({ preventScroll: false });
      return first;
    };

    const requiredFor = (stepEl) => {
      const checks = [];
      stepEl.querySelectorAll("[required]").forEach((field) => {
        if (field.type === "checkbox") {
          checks.push([field.checked, field, "Potvrďte souhlas se zpracováním osobních údajů."]);
        } else if (field.type === "email") {
          const value = field.value.trim();
          const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
          checks.push([ok, field, value ? "Zadejte platný e-mail." : "Vyplňte prosím všechna povinná pole."]);
        } else {
          checks.push([Boolean(field.value.trim()), field, "Vyplňte prosím všechna povinná pole."]);
        }
      });
      return checks;
    };

    const validateStep = (stepEl) => {
      clearInvalid();
      const failed = requiredFor(stepEl).filter(([ok]) => !ok);
      if (!failed.length) {
        if (status) status.hidden = true;
        return true;
      }
      failed.forEach(([, field]) => markInvalid(field));
      focusFirstInvalid();
      showStatus("error", failed[0][2]);
      return false;
    };

    const goTo = (step, { validate = true } = {}) => {
      const next = Math.min(Math.max(step, 1), steps.length);
      if (next > current && validate) {
        const currentEl = steps.find((el) => Number(el.dataset.step) === current);
        if (currentEl && !validateStep(currentEl)) {
          return;
        }
      }
      current = next;
      steps.forEach((el) => {
        const on = Number(el.dataset.step) === current;
        el.classList.toggle("is-active", on);
        el.hidden = !on;
      });
      navItems.forEach((item, index) => {
        const n = index + 1;
        item.classList.toggle("is-active", n === current);
        item.classList.toggle("is-done", n < current);
        const btn = item.querySelector("[data-step-target]");
        if (btn) {
          if (n === current) btn.setAttribute("aria-current", "step");
          else btn.removeAttribute("aria-current");
        }
      });
      if (backBtn) backBtn.hidden = current === 1;
      if (nextBtn) nextBtn.hidden = current === steps.length;
      if (submitBtn) submitBtn.hidden = current !== steps.length;
      form.querySelector(".inquiry-steps")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      const first = steps.find((el) => Number(el.dataset.step) === current)?.querySelector("input, select, textarea");
      first?.focus({ preventScroll: true });
    };

    if (isMulti) {
      nextBtn?.addEventListener("click", () => goTo(current + 1));
      backBtn?.addEventListener("click", () => goTo(current - 1, { validate: false }));
      stepButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
          const target = Number(btn.getAttribute("data-step-target"));
          if (!target || target === current) return;
          if (target < current) {
            goTo(target, { validate: false });
            return;
          }
          goTo(target);
        });
      });
      goTo(1, { validate: false });
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (isMulti) {
        const last = steps[steps.length - 1];
        if (last && !validateStep(last)) {
          goTo(steps.length, { validate: false });
          return;
        }
      }
      clearInvalid();
      const data = new FormData(form);
      const name = String(data.get("name") || "").trim();
      const email = String(data.get("email") || "").trim();
      const phone = String(data.get("phone") || "").trim();
      const company = String(data.get("company") || "").trim();
      const typRealizace = String(data.get("typ-realizace") || data.get("service") || "").trim();
      const typStavby = String(data.get("typ-stavby") || data.get("project-type") || "").trim();
      const location = String(data.get("location") || "").trim();
      const termin = String(data.get("termin") || "").trim();
      const message = String(data.get("message") || "").trim();
      const consent = Boolean(form.querySelector("[name='consent']")?.checked);
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      const phoneOk = !phone || /^[+\d][\d\s()./-]{5,}$/.test(phone);
      const failMessage = "Poptávku z webu nelze automaticky doručit. Napište nám na zakazky@austis.cz nebo zavolejte na +420 721 071 189.";
      const checks = [
        [Boolean(message), form.querySelector("#message"), "Vyplňte prosím všechna povinná pole."],
        [Boolean(name), form.querySelector("#name"), "Vyplňte prosím všechna povinná pole."],
        [emailOk, form.querySelector("#email"), email ? "Zadejte platný e-mail." : "Vyplňte prosím všechna povinná pole."],
        [phoneOk, form.querySelector("#phone"), "Zadejte platné telefonní číslo."],
        [consent, form.querySelector("[name='consent']"), "Potvrďte souhlas se zpracováním osobních údajů."],
      ];
      const invalid = checks.filter(([ok]) => !ok);
      if (invalid.length) {
        invalid.forEach(([, field]) => markInvalid(field));
        if (isMulti) {
          const firstInvalidStep = Number(invalid[0]?.[1]?.closest(".inquiry-step")?.dataset.step) || 3;
          goTo(firstInvalidStep, { validate: false });
        }
        focusFirstInvalid();
        showStatus("error", invalid[0][2]);
        return;
      }
      const realizaceLabel = form.querySelector("#typ-realizace")?.selectedOptions?.[0]?.textContent?.trim() || typRealizace;
      const typeLabel = form.querySelector("#typ-stavby")?.selectedOptions?.[0]?.textContent?.trim() || typStavby;
      const body = [
        `Jméno: ${name}`,
        company ? `Společnost: ${company}` : "",
        `E-mail: ${email}`,
        phone ? `Telefon: ${phone}` : "",
        realizaceLabel && realizaceLabel !== "Vyberte typ realizace" ? `Typ realizace: ${realizaceLabel}` : "",
        typeLabel && typeLabel !== "Vyberte typ" ? `Typ stavby: ${typeLabel}` : "",
        location ? `Lokalita: ${location}` : "",
        termin ? `Předpokládaný termín: ${termin}` : "",
        "",
        message,
      ].filter(Boolean).join("\n");
      const href = `mailto:zakazky@austis.cz?subject=${encodeURIComponent("Poptávka z webu AUSTIS Pozemní stavby")}&body=${encodeURIComponent(body)}`;
      try {
        window.location.href = href;
      } catch (error) {
        /* no mail client is not a delivery confirmation */
      }
      showStatus("notice", failMessage);
    });
  }

  function isShown(el) {
    return !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  }

  function initHeroParallax() {
    const stacks = Array.from(document.querySelectorAll(".hero-bg-stack, .mobile-hero-bg-stack"));
    if (!stacks.length) {
      return;
    }

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobileQuery = window.matchMedia("(max-width: 1024px)");
    const layers = stacks.map((stack) => {
      let layer = stack.querySelector(":scope > .hero-parallax-layer");
      if (!layer) {
        layer = document.createElement("div");
        layer.className = "hero-parallax-layer";
        layer.setAttribute("aria-hidden", "true");
        while (stack.firstChild) {
          layer.appendChild(stack.firstChild);
        }
        stack.appendChild(layer);
      }
      return {
        stack,
        layer,
        hero: stack.closest(".hero, .mobile-hero") || stack,
      };
    });

    let frame = 0;
    let listening = false;

    function resetLayers() {
      layers.forEach(({ layer }) => {
        layer.style.transform = "";
        layer.style.willChange = "";
      });
    }

    function paint() {
      frame = 0;
      if (motionQuery.matches) {
        resetLayers();
        return;
      }

      const mobile = mobileQuery.matches;
      const factor = mobile ? 0.08 : 0.12;
      const scaleTo = mobile ? 1.06 : 1.075;
      const artboardScale = mobile
        ? 1
        : Number.parseFloat(getComputedStyle(root).getPropertyValue("--scale")) || 1;

      layers.forEach(({ layer, hero }) => {
        if (!isShown(hero) && !isShown(layer)) {
          layer.style.willChange = "";
          return;
        }

        const rect = hero.getBoundingClientRect();
        const height = rect.height || 1;
        const traveled = Math.min(Math.max(-rect.top, 0), height);
        const progress = traveled / height;
        const scale = 1 + (scaleTo - 1) * progress;
        const coverPx = ((scale - 1) / 2) * height;
        const y = Math.min((traveled * factor) / artboardScale, coverPx / artboardScale);
        layer.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        layer.style.willChange = progress > 0 && progress < 1 ? "transform" : "";
      });
    }

    function requestPaint() {
      if (frame) {
        return;
      }
      frame = window.requestAnimationFrame(paint);
    }

    function start() {
      if (listening || motionQuery.matches) {
        paint();
        return;
      }
      listening = true;
      if (window.austisLenis && typeof window.austisLenis.on === "function") {
        window.austisLenis.on("scroll", requestPaint);
      }
      window.addEventListener("scroll", requestPaint, { passive: true });
      window.addEventListener("resize", requestPaint, { passive: true });
      paint();
    }

    function stop() {
      if (!listening) {
        paint();
        return;
      }
      listening = false;
      if (window.austisLenis && typeof window.austisLenis.off === "function") {
        window.austisLenis.off("scroll", requestPaint);
      }
      window.removeEventListener("scroll", requestPaint);
      window.removeEventListener("resize", requestPaint);
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
      resetLayers();
    }

    function syncMotion(event) {
      if ((event && event.matches) || motionQuery.matches) {
        stop();
      } else {
        start();
      }
    }

    if (typeof motionQuery.addEventListener === "function") {
      motionQuery.addEventListener("change", syncMotion);
    } else if (typeof motionQuery.addListener === "function") {
      motionQuery.addListener(syncMotion);
    }

    syncMotion();
  }

  function initMediaParallax() {
    const images = Array.from(document.querySelectorAll(".gd-split figure > img, .picked-media img, .realizace-media > img")).filter((img) => {
      const src = img.getAttribute("src") || "";
      return !src.endsWith(".svg");
    });
    if (!images.length) {
      return;
    }

    const items = images.map((img) => ({
      img,
      frame: img.closest(".gd-split figure, .picked-media, .realizace-media") || img.parentElement,
    }));

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobileQuery = window.matchMedia("(max-width: 1024px)");
    const OVERSIZE = 0.18;
    let frame = 0;
    let listening = false;

    function resetImages() {
      document.documentElement.classList.remove("has-media-parallax");
      items.forEach(({ img }) => {
        img.style.transform = "";
        img.style.willChange = "";
      });
    }

    function paint() {
      frame = 0;
      if (motionQuery.matches) {
        resetImages();
        return;
      }

      const viewH = window.innerHeight || 1;
      const travel = mobileQuery.matches ? 0.08 : 0.12;

      items.forEach(({ img, frame: box }) => {
        if (!isShown(box) && !isShown(img)) {
          img.style.willChange = "";
          return;
        }

        const rect = box.getBoundingClientRect();
        if (rect.bottom < -40 || rect.top > viewH + 40) {
          img.style.willChange = "";
          return;
        }

        const height = box.offsetHeight || rect.height || 1;
        const maxShift = height * OVERSIZE * 0.42;
        const centerDelta = viewH / 2 - (rect.top + rect.height / 2);
        const k = (travel * height) / (viewH + height);
        const y = Math.max(-maxShift, Math.min(maxShift, centerDelta * k));
        img.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
        img.style.willChange = "transform";
      });
    }

    function requestPaint() {
      if (frame) {
        return;
      }
      frame = window.requestAnimationFrame(paint);
    }

    function start() {
      if (motionQuery.matches) {
        resetImages();
        return;
      }
      document.documentElement.classList.add("has-media-parallax");
      if (!listening) {
        listening = true;
        if (window.austisLenis && typeof window.austisLenis.on === "function") {
          window.austisLenis.on("scroll", requestPaint);
        }
        window.addEventListener("scroll", requestPaint, { passive: true });
        window.addEventListener("resize", requestPaint, { passive: true });
      }
      paint();
    }

    function stop() {
      listening = false;
      if (window.austisLenis && typeof window.austisLenis.off === "function") {
        window.austisLenis.off("scroll", requestPaint);
      }
      window.removeEventListener("scroll", requestPaint);
      window.removeEventListener("resize", requestPaint);
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
      resetImages();
    }

    function syncMotion(event) {
      if ((event && event.matches) || motionQuery.matches) {
        stop();
      } else {
        start();
      }
    }

    if (typeof motionQuery.addEventListener === "function") {
      motionQuery.addEventListener("change", syncMotion);
    } else if (typeof motionQuery.addListener === "function") {
      motionQuery.addListener(syncMotion);
    }

    syncMotion();
  }

  function initBackToTop() {
    if (document.querySelector(".back-to-top")) {
      return;
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "back-to-top";
    btn.setAttribute("aria-label", "Zpět nahoru");
    btn.innerHTML =
      '<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="butt" stroke-linejoin="miter" stroke-miterlimit="8"><path d="M6 15l6-6 6 6"/></svg>';
    document.body.appendChild(btn);

    const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let frame = 0;

    function pageY() {
      if (window.austisLenis && typeof window.austisLenis.scroll === "number") {
        return window.austisLenis.scroll;
      }
      return window.scrollY || 0;
    }

    function paint() {
      frame = 0;
      const show = pageY() > 300;
      if (show === visible) {
        return;
      }
      visible = show;
      btn.classList.toggle("is-visible", show);
    }

    function requestPaint() {
      if (!frame) {
        frame = window.requestAnimationFrame(paint);
      }
    }

    btn.addEventListener("click", () => {
      if (window.austisLenis && typeof window.austisLenis.scrollTo === "function") {
        window.austisLenis.scrollTo(0, { immediate: reduceQuery.matches });
      } else {
        window.scrollTo({ top: 0, behavior: reduceQuery.matches ? "auto" : "smooth" });
      }
    });

    if (window.austisLenis && typeof window.austisLenis.on === "function") {
      window.austisLenis.on("scroll", requestPaint);
    }
    window.addEventListener("scroll", requestPaint, { passive: true });
    paint();
  }

  updateScale();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      updateScale();
      fitHeroPanel();
    });
  }
  prepareDesignLines();
  const heroApi = prepareHeroDots();
  initHeroVideo(revealHeroLines);
  prepareReferenceCarousel(heroApi);
  prepareNavState();
  revealScrollLines();
  initResponsibilityScrollReveal();
  initContactStepsReveal();
  initMidpageScrollReveal();
  initScrollNavShell();
  initLightbox();
  initInquirySelects();
  initAustisDropdowns();
  initRealizaceFilters();
  initInquiryHashScroll();
  initServicePrefill();
  initSmoothScroll();
  initMobileMenu();
  initSiteSearch();
  initInquiryForm();
  initCopyIds();
  initHeroBackgroundCycle();
  initHeroParallax();
  initMediaParallax();
  initBackToTop();

  window.addEventListener("resize", updateScale, { passive: true });
  window.addEventListener("resize", () => designLines.forEach(setLineDirection), { passive: true });
})();
