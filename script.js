/* Core Interactivity Script - Shivora Labs */

document.addEventListener("DOMContentLoaded", () => {
  // 1. Sticky Navigation Scroll Effect
  const header = document.querySelector(".uni-header, .site-header");
  const handleScroll = () => {
    if (!header) return;
    if (window.scrollY > 20) {
      header.classList.add("scrolled");
    } else {
      header.classList.remove("scrolled");
    }
  };
  window.addEventListener("scroll", handleScroll);
  const syncHeaderHeight = () => {
    if (header) {
      document.documentElement.style.setProperty("--header-h", `${Math.round(header.getBoundingClientRect().height)}px`);
    }
  };
  syncHeaderHeight();
  window.addEventListener("resize", syncHeaderHeight);
  window.addEventListener("load", syncHeaderHeight);

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;
  let lenis = null;

  if (!prefersReducedMotion && typeof Lenis !== "undefined") { // force on desktop incl. touchscreen laptops; only reduced-motion skips
    lenis = new Lenis({
      smoothWheel: true,
      syncTouch: false,
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t))
    });
    // Native CSS smooth scrolling fights Lenis (double easing /
    // anchor jumps); Lenis owns scrolling while it is active.
    document.documentElement.classList.add("lenis-active");

    if (typeof gsap !== "undefined" && typeof ScrollTrigger !== "undefined") {
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (time) => {
        lenis.raf(time);
        requestAnimationFrame(raf);
      };
      requestAnimationFrame(raf);
    }
  }

  if (!prefersReducedMotion && typeof gsap !== "undefined" && typeof ScrollTrigger !== "undefined") {
    gsap.registerPlugin(ScrollTrigger);

    // Hero headline line-mask reveal
    const heroHeadline = document.querySelector(".hero h1");
    let headlineDuration = 0.9;
    if (false && heroHeadline) {
      const originalHTML = heroHeadline.innerHTML;
      const words = heroHeadline.innerText.trim().split(/\s+/);
      if (words.length > 0) {
        heroHeadline.innerHTML = words.map((w) => `<span class="hw">${w}</span>`).join(" ");
        const spans = Array.from(heroHeadline.querySelectorAll(".hw"));
        const lines = [];
        let currentTop = null;
        let currentLine = [];
        spans.forEach((span) => {
          const top = span.offsetTop;
          if (currentTop === null || Math.abs(top - currentTop) <= 4) {
            currentTop = top;
            currentLine.push(span.textContent);
          } else {
            lines.push(currentLine.join(" "));
            currentTop = top;
            currentLine = [span.textContent];
          }
        });
        if (currentLine.length) lines.push(currentLine.join(" "));

        if (lines.length > 0) {
          heroHeadline.innerHTML = lines
            .map((line) => `<span class="hero-line-mask"><span class="hero-line">${line}</span></span>`)
            .join("");
          const lineEls = heroHeadline.querySelectorAll(".hero-line");
          gsap.from(lineEls, {
            y: 14,
            opacity: 0,
            duration: 0.85,
            stagger: 0.12,
            ease: "power2.out",
            clearProps: "transform,opacity"
          });
          headlineDuration = 1.0 + (lineEls.length - 1) * 0.14;
        } else {
          heroHeadline.innerHTML = originalHTML;
        }
      }

      // Gold accent line draws left-to-right after headline lands
      const goldLine = document.createElement("span");
      goldLine.className = "hero-gold-line";
      goldLine.setAttribute("aria-hidden", "true");
      heroHeadline.insertAdjacentElement("afterend", goldLine);
      gsap.from(goldLine, {
        scaleX: 0,
        duration: 0.9,
        delay: Math.max(0.5, headlineDuration - 0.15),
        ease: "power2.out"
      });
    }

    gsap.from(".hero .hero-actions", {
      y: 16,
      opacity: 0,
      duration: 0.9,
      delay: 0.25,
      ease: "power2.out",
      clearProps: "transform,opacity"
    });

    // Magnetic primary hero button (desktop mouse only)
    const primaryHeroBtn = document.querySelector(".hero .hero-actions a");
    if (primaryHeroBtn && !isTouchDevice) {
      primaryHeroBtn.addEventListener("mousemove", (e) => {
        const rect = primaryHeroBtn.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.2;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.2;
        const x = Math.max(-6, Math.min(6, dx));
        const y = Math.max(-6, Math.min(6, dy));
        gsap.to(primaryHeroBtn, { x, y, duration: 0.35, ease: "power2.out" });
      });
      primaryHeroBtn.addEventListener("mouseleave", () => {
        gsap.to(primaryHeroBtn, { x: 0, y: 0, duration: 0.85, ease: "elastic.out(1, 0.45)" });
      });
    }



    const mileageFill = document.querySelector(".shoe-mileage-fill");
    const mileageCount = document.querySelector(".shoe-mileage-count");
    if (mileageFill && mileageCount) {
      const counter = { val: 0 };
      gsap.from(mileageFill, {
        scaleX: 0,
        duration: 1.2,
        ease: "power2.out",
        scrollTrigger: {
          trigger: ".shoe-mileage",
          start: "top 88%",
          once: true
        }
      });
      gsap.to(counter, {
        val: 300,
        duration: 1.2,
        ease: "power2.out",
        scrollTrigger: {
          trigger: ".shoe-mileage",
          start: "top 88%",
          once: true
        },
        onUpdate: () => {
          mileageCount.textContent = Math.round(counter.val);
        }
      });
    }
  }

  // Cadens phone cycle: Home (2.2s) -> Track (2.2s) -> Weekly
  // Report (2.2s) -> logo animation video (full) -> repeat, while
  // in view. States show-home / show-track / show-weekly /
  // video-playing mutually exclusive; first paint complete Home.
  const cadensVideo = document.querySelector(".cadens-video");
  if (cadensVideo) {
    const frame = cadensVideo.closest(".cadens-phone-frame");
    let timers = [], inView = false;
    const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const setState = (state) => {
      if (!frame) return;
      frame.classList.remove("show-home", "show-track", "show-weekly", "video-playing", "show-screen");
      frame.classList.add(state);
    };
    const showHome = () => setState("show-home");
    const showTrack = () => setState("show-track");
    const showWeekly = () => setState("show-weekly");
    const showVideo = () => setState("video-playing");
    const playCycle = () => {
      if (!inView) return;
      showHome();
      later(() => { if (inView) showTrack(); }, 2200);
      later(() => { if (inView) showWeekly(); }, 4400);
      later(() => {
        if (!inView) return;
        try { cadensVideo.currentTime = 0; } catch (e) {}
        const dur = (cadensVideo.duration && isFinite(cadensVideo.duration))
          ? cadensVideo.duration * 1000 : 4200;
        cadensVideo.play().then(showVideo).catch(showHome);
        later(playCycle, Math.max(1200, dur - 150));
      }, 6600);
    };
    cadensVideo.addEventListener("ended", () => {
      if (inView && frame && frame.classList.contains("video-playing")) playCycle();
    });
    if (prefersReducedMotion) {
      cadensVideo.removeAttribute("autoplay");
      cadensVideo.pause();
      showHome();
    } else if ("IntersectionObserver" in window) {
      const videoObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !inView) {
            inView = true; playCycle();
          } else if (!entry.isIntersecting && inView) {
            inView = false; clearTimers(); cadensVideo.pause(); showHome();
            try { cadensVideo.currentTime = 0; } catch (e) {}
          }
        });
      }, { threshold: 0.25 });
      videoObserver.observe(cadensVideo);
    } else { showHome(); }
  }

  // Keep in-page navigation landing positions consistent with the sticky header.
  const legacyHashMap = {
    "#work": "#home",
    "#services": "#studio",
    "#apps": "#pipeline"
  };

  function scrollToAnchor(targetId, updateHash = true, behavior = "smooth") {
    if (!targetId || targetId === "#") return;
    targetId = legacyHashMap[targetId] || targetId;
    const target = document.querySelector(targetId);
    if (!target) return;

    target.querySelectorAll(".reveal").forEach((el) => el.classList.add("is-visible"));
    if (target.classList.contains("reveal")) target.classList.add("is-visible");
    // Land the eyebrow itself 56px below the 65px header
    // (121px from viewport top) on every anchor. Section/panel
    // top padding differs per section (Services eyebrow landed
    // y88 vs About y121 when targeting the section top), so
    // target the kicker element directly, eyebrow-first.
    // About eyebrow: .about-panel > .section-kicker; Services:
    // .section-head > .section-kicker. Match both explicitly.
    const visibleTarget = target.querySelector(
      ".about-panel .section-kicker, .section-head .section-kicker, .section-kicker, .eyebrow, .kicker"
    ) || target;
    const headerHeight = header ? header.getBoundingClientRect().height : 65;
    const landingTop = () => {
      return visibleTarget.getBoundingClientRect().top + window.scrollY - (headerHeight + 56);
    };
    if (lenis) {
      // Target the eyebrow element itself with exact offset so
      // Lenis lands it at header+56 (y121) with no correction snap.
      lenis.scrollTo(visibleTarget, {
        offset: -(headerHeight + 56),
        immediate: behavior === "auto",
        duration: 1.2
      });
    } else {
      window.scrollTo({ top: Math.max(0, landingTop()), behavior });
    }
    // Settle correction: reveal transitions / Lenis easing can
    // leave the eyebrow a few dozen px off (Contact differed
    // from other sections). Re-measure once settled and nudge
    // to the exact landing if still close and user hasn't
    // scrolled away.
    const token = ++scrollToAnchor.token;
    window.setTimeout(() => {
      if (token !== scrollToAnchor.token) return;
      const headerHeight = header ? header.getBoundingClientRect().height : 0;
      const delta = visibleTarget.getBoundingClientRect().top - (headerHeight + 56);
      if (Math.abs(delta) > 1 && Math.abs(delta) < 160) {
        const corrected = Math.max(0, window.scrollY + delta);
        if (lenis) lenis.scrollTo(corrected, { duration: 0.3 });
        else window.scrollTo({ top: corrected, behavior: "auto" });
      }
    }, behavior === "auto" ? 60 : 1400);
    if (updateHash) {
      history.pushState(null, "", targetId);
    }
  }

  scrollToAnchor.token = 0;
  ["wheel", "touchstart"].forEach((evt) =>
    window.addEventListener(evt, () => { scrollToAnchor.token++; }, { passive: true })
  );
  // Scrollspy: Home / Services (#studio) / About underline follows
  // click and scroll position. Nav links are "/#studio" style, so
  // match by hash, not by href prefix.
  const spyMap = { "#home": "/", "#studio": "/#studio", "#about": "/#about" };
  let spyLockUntil = 0;
  function setActiveNav(hash) {
    const href = spyMap[hash];
    if (!href) return;
    document.querySelectorAll(".uni-links a, .mobile-drawer a").forEach((a) => {
      const on = a.getAttribute("href") === href;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  }
  function updateScrollspy() {
    if (Date.now() < spyLockUntil) return;
    const probe = window.scrollY + 140;
    let current = "#home";
    ["#about", "#studio"].forEach((id) => {
      const el = document.querySelector(id);
      if (el && el.getBoundingClientRect().top + window.scrollY <= probe) current = id;
    });
    setActiveNav(current);
  }
  if (document.querySelector("#studio")) {
    window.addEventListener("scroll", updateScrollspy, { passive: true });
    if (lenis) lenis.on("scroll", updateScrollspy);
    updateScrollspy();
  }

  // Intercept same-page anchors in every form the site uses:
  // "#studio", "/#studio" (uni-header/drawer) and "/" for Home.
  // Cross-page links (e.g. /#studio from /contact/) navigate
  // normally; the hash handler below lands them on arrival.
  document.querySelectorAll('a[href*="#"], a[href="/"]').forEach(anchor => {
    anchor.addEventListener("click", (event) => {
      let url;
      try { url = new URL(anchor.getAttribute("href"), window.location.href); }
      catch (e) { return; }
      const samePage = url.pathname === window.location.pathname ||
        (url.pathname === "/" && window.location.pathname === "/index.html");
      if (!samePage) return;
      if (!url.hash) {
        // Home link while already home: smooth-scroll to top.
        event.preventDefault();
        spyLockUntil = Date.now() + 1400;
        setActiveNav("#home");
        if (lenis) lenis.scrollTo(0);
        else window.scrollTo({ top: 0, behavior: "smooth" });
        history.pushState(null, "", "/");
        return;
      }
      const targetId = legacyHashMap[url.hash] || url.hash;
      if (!document.querySelector(targetId)) return;
      event.preventDefault();
      spyLockUntil = Date.now() + 1400;
      setActiveNav(targetId);
      scrollToAnchor(targetId);
    });
  });

  if (window.location.hash) {
    setActiveNav(legacyHashMap[window.location.hash] || window.location.hash);
    if (legacyHashMap[window.location.hash]) {
      history.replaceState(null, "", legacyHashMap[window.location.hash]);
    }
    window.setTimeout(() => scrollToAnchor(window.location.hash, false, "auto"), 80);
    window.setTimeout(() => scrollToAnchor(window.location.hash, false, "auto"), 260);
    window.setTimeout(() => scrollToAnchor(window.location.hash, false, "auto"), 700);
    window.addEventListener("load", () => scrollToAnchor(window.location.hash, false, "auto"));
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => scrollToAnchor(window.location.hash, false, "auto"));
    }
  }

  window.addEventListener("hashchange", () => {
    setActiveNav(legacyHashMap[window.location.hash] || window.location.hash);
    if (legacyHashMap[window.location.hash]) {
      history.replaceState(null, "", legacyHashMap[window.location.hash]);
    }
    scrollToAnchor(window.location.hash, false);
  });

  // 2. Mobile Drawer Navigation Toggle
  const hamburger = document.querySelector(".hamburger");
  const drawer = document.querySelector(".mobile-drawer");
  const drawerLinks = document.querySelectorAll(".mobile-drawer a");

  if (hamburger && drawer) {
    const toggleMenu = () => {
      const isOpen = drawer.classList.contains("open");
      drawer.classList.toggle("open");
      
      // Update hamburger SVG icon based on state
      if (!isOpen) {
        hamburger.innerHTML = `
          <svg viewBox="0 0 24 24">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        `;
      } else {
        hamburger.innerHTML = `
          <svg viewBox="0 0 24 24">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        `;
      }
    };

    hamburger.addEventListener("click", toggleMenu);

    // Close drawer when link clicked
    drawerLinks.forEach(link => {
      link.addEventListener("click", () => {
        if (drawer.classList.contains("open")) {
          toggleMenu();
        }
      });
    });
  }

  // Fail-safe: ensure all .reveal elements are visible even if IO/GSAP is slow
  window.setTimeout(() => {
    document.querySelectorAll(".reveal:not(.is-visible)").forEach((el) => {
      el.classList.add("is-visible");
    });
  }, 1200);

  // 3. Scroll Reveal System using IntersectionObserver
  const revealElements = document.querySelectorAll(".reveal");
  if (revealElements.length > 0) {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          // Optionally stop observing once revealed
          revealObserver.unobserve(entry.target);
        }
      });
    }, {
      root: null,
      threshold: 0.1,
      rootMargin: "0px 0px -40px 0px" // Triggers slightly before element enters viewport
    });

    revealElements.forEach(el => revealObserver.observe(el));
  }

  // 4. Back to Top Button
  const backToTop = document.querySelector(".back-to-top");
  if (backToTop) {
    backToTop.addEventListener("click", () => {
      if (lenis) lenis.scrollTo(0);
      else window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // 5. Copy Email Helper Function
  window.copyEmailHelper = (text, successMsg, statusElId) => {
    const statusEl = document.getElementById(statusElId);
    navigator.clipboard.writeText(text).then(() => {
      if (statusEl) {
        statusEl.textContent = successMsg;
        statusEl.style.display = "block";
        statusEl.classList.add("is-visible");
        setTimeout(() => {
          statusEl.classList.remove("is-visible");
          statusEl.style.display = "none";
        }, 4000);
      } else {
        alert(successMsg);
      }
    }).catch(() => {
      const fallbackMsg = "Could not automatically copy. Please copy manually: " + text;
      if (statusEl) {
        statusEl.textContent = fallbackMsg;
        statusEl.style.display = "block";
        statusEl.classList.add("is-visible");
      } else {
        alert(fallbackMsg);
      }
    });
  };

  // 6. Shivora Assistant FAQ Widget
  const assistantFaqs = [
    {
      id: "services",
      label: "What do you build?",
      keywords: ["services", "build", "make", "apps", "websites", "website", "workflow", "automation", "ai"],
      answer: 'Shivora Labs designs and builds premium websites, focused apps, dashboards, workflow tools, and practical AI-assisted systems. The goal is software that feels polished, useful, and ready for real users.'
    },
    {
      id: "cadens",
      label: "What is Cadens?",
      keywords: ["cadens", "app", "routine", "fitness", "tracker", "rhythm"],
      answer: "Cadens is Shivora Labs' in-house routine and fitness rhythm app. It shows the level of product polish, privacy care, and interface quality we bring to client work."
    },
    {
      id: "process",
      label: "How does a project start?",
      keywords: ["process", "start", "begin", "timeline", "steps", "roadmap", "project"],
      answer: 'Most projects start with a short discovery conversation: what you want to build, who it is for, what is already in place, and what success should look like. From there, Shivora Labs can shape a clear design and build plan.'
    },
    {
      id: "fit",
      label: "What projects fit best?",
      keywords: ["fit", "good fit", "custom", "dashboard", "portal", "founder", "startup", "business"],
      answer: 'Good fits include apps, product MVPs, premium company websites, internal dashboards, client portals, workflow automation, and AI-assisted tools for founders, small teams, and growing businesses.'
    },
    {
      id: "pricing",
      label: "Do you list pricing?",
      keywords: ["price", "pricing", "cost", "budget", "quote", "estimate"],
      answer: 'Pricing depends on scope, complexity, integrations, timeline, and how much design or product strategy is needed. The fastest path is to share a few project notes so Shivora Labs can respond with a realistic next step.'
    },
    {
      id: "contact",
      label: "How do I contact Shivora Labs?",
      keywords: ["contact", "email", "support", "message", "reach", "talk"],
      answer: 'You can use the Request a Quote form on this page or email support@shivoralabs.com. If this conversation is useful, you can also send the transcript from this assistant.'
    },
    {
      id: "privacy",
      label: "Where are Cadens policies?",
      keywords: ["privacy", "policy", "terms", "safety", "legal"],
      answer: 'Cadens policy pages are available here: <a href="/cadens/privacy/">Privacy Policy</a> and <a href="/cadens/terms/">Terms and Safety</a>.'
    }
  ];

  const assistantRoot = document.createElement("div");
  assistantRoot.className = "assistant-widget";
  assistantRoot.innerHTML = `
    <button class="assistant-launcher" type="button" aria-label="Open Shivora Assistant">
      <img src="/Icons/favicon-120.png" alt="" />
      <span>Shivora Assistant</span>
    </button>
    <div class="assistant-panel" aria-label="Shivora Assistant" aria-live="polite">
      <div class="assistant-header">
        <div class="assistant-title">
          <img src="/Icons/favicon-120.png" alt="" />
          <div>
            <strong>Shivora Assistant</strong>
            <span>Common questions, quick answers</span>
          </div>
        </div>
        <button class="assistant-close" type="button" aria-label="Close assistant">&times;</button>
      </div>
      <div class="assistant-messages" id="assistant-messages"></div>
      <div class="assistant-footer">
        <form class="assistant-input-row" id="assistant-form">
          <input id="assistant-input" type="text" autocomplete="off" placeholder="Ask about services, Cadens, pricing..." />
          <button type="submit">Ask</button>
        </form>
        <div class="assistant-actions">
          <button class="assistant-secondary" type="button" id="assistant-send-transcript">Send conversation</button>
          <button class="assistant-secondary" type="button" id="assistant-start-project">Request a quote</button>
        </div>
        <form class="assistant-handoff" id="assistant-handoff" action="https://formsubmit.co/ajax/support@shivoralabs.com" method="POST">
          <input type="text" name="_honey" style="display:none" tabindex="-1" autocomplete="off" />
          <input type="hidden" name="_subject" value="Shivora Assistant conversation" />
          <input type="hidden" name="_template" value="table" />
          <input type="hidden" name="_captcha" value="false" />
          <input name="name" autocomplete="name" placeholder="Your name" required />
          <input name="email" type="email" autocomplete="email" placeholder="Your email" required />
          <textarea name="note" placeholder="Optional note for Shivora Labs"></textarea>
          <button type="submit">Send to Shivora Labs</button>
        </form>
        <p class="assistant-status" id="assistant-status"></p>
      </div>
    </div>
  `;
  document.body.appendChild(assistantRoot);

  const assistantLauncher = assistantRoot.querySelector(".assistant-launcher");
  const assistantClose = assistantRoot.querySelector(".assistant-close");
  const assistantMessages = assistantRoot.querySelector("#assistant-messages");
  const assistantForm = assistantRoot.querySelector("#assistant-form");
  const assistantInput = assistantRoot.querySelector("#assistant-input");
  const transcriptButton = assistantRoot.querySelector("#assistant-send-transcript");
  const projectButton = assistantRoot.querySelector("#assistant-start-project");
  const handoffForm = assistantRoot.querySelector("#assistant-handoff");
  const assistantStatus = assistantRoot.querySelector("#assistant-status");
  const assistantTranscript = [];

  function recordAssistantMessage(speaker, text) {
    assistantTranscript.push({
      speaker,
      text: text.replace(/<[^>]*>/g, ""),
      time: new Date().toLocaleString()
    });
  }

  function addAssistantMessage(text, speaker) {
    const message = document.createElement("div");
    message.className = "assistant-message " + speaker;
    message.innerHTML = text;
    assistantMessages.appendChild(message);
    assistantMessages.scrollTop = assistantMessages.scrollHeight;
    recordAssistantMessage(speaker === "user" ? "Visitor" : "Shivora Assistant", text);
  }

  function addQuickQuestions() {
    const quick = document.createElement("div");
    quick.className = "assistant-quick";
    assistantFaqs.slice(0, 6).forEach((faq) => {
      const button = document.createElement("button");
      button.className = "assistant-chip";
      button.type = "button";
      button.textContent = faq.label;
      button.addEventListener("click", () => answerAssistantQuestion(faq.label));
      quick.appendChild(button);
    });
    assistantMessages.appendChild(quick);
  }

  function findAssistantAnswer(question) {
    const normalized = question.toLowerCase();
    return assistantFaqs.find((faq) => faq.keywords.some((keyword) => normalized.includes(keyword))) || null;
  }

  function answerAssistantQuestion(question) {
    const cleanQuestion = question.trim();
    if (!cleanQuestion) return;
    addAssistantMessage(cleanQuestion, "user");

    const match = findAssistantAnswer(cleanQuestion);
    if (match) {
      addAssistantMessage(match.answer, "bot");
      return;
    }

    addAssistantMessage("I can help with Shivora Labs services, Cadens, project fit, pricing, policies, and contact details. For a specific project answer, send this conversation and Shivora Labs can review the details.", "bot");
  }

  function openAssistant() {
    assistantRoot.classList.add("is-open");
    assistantInput.focus();
    if (!assistantMessages.dataset.started) {
      assistantMessages.dataset.started = "true";
      addAssistantMessage("Hi, I am Shivora Assistant. I can answer common questions about Shivora Labs, Cadens, services, project fit, and how to get in touch.", "bot");
      addQuickQuestions();
    }
  }

  assistantLauncher.addEventListener("click", () => {
    if (assistantRoot.classList.contains("is-open")) {
      assistantRoot.classList.remove("is-open");
    } else {
      openAssistant();
    }
  });

  assistantClose.addEventListener("click", () => assistantRoot.classList.remove("is-open"));

  document.addEventListener("click", (event) => {
    if (!assistantRoot.classList.contains("is-open")) return;
    if (assistantRoot.contains(event.target)) return;
    assistantRoot.classList.remove("is-open");
  });

  assistantForm.addEventListener("submit", (event) => {
    event.preventDefault();
    answerAssistantQuestion(assistantInput.value);
    assistantInput.value = "";
  });

  transcriptButton.addEventListener("click", () => {
    openAssistant();
    handoffForm.classList.toggle("is-visible");
    assistantStatus.textContent = handoffForm.classList.contains("is-visible")
      ? "Add your details to send this conversation to Shivora Labs."
      : "";
  });

  projectButton.addEventListener("click", () => {
    scrollToAnchor("#contact");
    assistantRoot.classList.remove("is-open");
  });

  handoffForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const submitButton = handoffForm.querySelector("button");
    submitButton.disabled = true;
    submitButton.textContent = "Sending...";

    const transcriptText = assistantTranscript
      .map((entry) => `${entry.time} - ${entry.speaker}: ${entry.text}`)
      .join("\n\n");

    const data = {
      name: handoffForm.elements.name.value.trim(),
      email: handoffForm.elements.email.value.trim(),
      note: handoffForm.elements.note.value.trim(),
      transcript: transcriptText,
      _subject: "Shivora Assistant conversation from " + handoffForm.elements.name.value.trim(),
      _template: "table",
      _captcha: "false",
      _honey: handoffForm.elements._honey.value
    };

    fetch(handoffForm.action, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify(data)
    })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(() => {
        handoffForm.reset();
        handoffForm.classList.remove("is-visible");
        assistantStatus.textContent = "Thank you. The conversation has been sent to Shivora Labs.";
      })
      .catch(() => {
        assistantStatus.textContent = "The conversation could not be sent right now. Please email support@shivoralabs.com directly.";
      })
      .finally(() => {
        submitButton.disabled = false;
        submitButton.textContent = "Send to Shivora Labs";
      });
  });
});
