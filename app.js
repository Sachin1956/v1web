/**
 * CodeCrown: Battle for the Crown 2026 — Maximalist Arcade-Royale Script
 * Zero-build plain JS compatible with GitHub Pages and file://.
 * All dynamic/config/API/user strings use textContent only.
 */
(function () {
  "use strict";

  const config = window.CODECROWN_CONFIG || {};
  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };

  function setText(id, value, fallback) {
    const el = document.getElementById(id);
    if (!el) return;
    const text = typeof value === "string" && value.trim() ? value.trim() : fallback;
    if (text !== undefined) el.textContent = text;
  }

  function isSafeImagePath(src) {
    if (typeof src !== "string") return false;
    const trimmed = src.trim();
    if (!trimmed) return false;
    if (/^(javascript|vbscript|data):/i.test(trimmed)) return false;
    return true;
  }

  function getInitials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "C";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function toNum(val) {
    const n = Number(val);
    return Number.isFinite(n) ? n : 0;
  }

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function easeOutExpo(t) {
    return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
  }

  /* -------------------------------------------------------------------------
     0. Synthesized Arcade Sound Engine (muted by default, lazy AudioContext)
     ------------------------------------------------------------------------- */
  const sfx = (function createSoundEngine() {
    let enabled = false;
    try {
      enabled = window.localStorage && window.localStorage.getItem("codecrown_sfx") === "1";
    } catch (_) {}
    let ctx = null;

    function getCtx() {
      if (!enabled) return null;
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { ctx = new AC(); } catch (_) { return null; }
      }
      if (ctx.state === "suspended") {
        try { ctx.resume(); } catch (_) {}
      }
      return ctx;
    }

    function tone(freq, endFreq, dur, type, vol, delay) {
      const ac = getCtx();
      if (!ac) return;
      try {
        const t0 = ac.currentTime + (delay || 0);
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type || "triangle";
        osc.frequency.setValueAtTime(freq, t0);
        if (endFreq && endFreq !== freq) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + dur);
        }
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(vol || 0.08, t0 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch (_) {}
    }

    function syncButton() {
      const btn = document.getElementById("sound-toggle");
      if (btn) btn.setAttribute("aria-pressed", String(enabled));
    }

    return {
      isEnabled: () => enabled,
      initToggle() {
        const btn = document.getElementById("sound-toggle");
        if (!btn) return;
        syncButton();
        btn.addEventListener("click", () => {
          enabled = !enabled;
          try { window.localStorage.setItem("codecrown_sfx", enabled ? "1" : "0"); } catch (_) {}
          syncButton();
          if (enabled) tone(520, 760, 0.11, "triangle", 0.07, 0);
        });
      },
      playPunch(punched) {
        if (punched) {
          tone(185, 68, 0.12, "square", 0.075, 0);
          tone(660, 880, 0.09, "triangle", 0.055, 0.03);
        } else {
          tone(280, 150, 0.08, "triangle", 0.05, 0);
        }
      },
      playShock() {
        tone(160, 48, 0.24, "sawtooth", 0.06, 0);
        tone(420, 190, 0.16, "triangle", 0.04, 0.02);
      },
      playMorph() {
        tone(340, 620, 0.13, "triangle", 0.065, 0);
      },
      playSeal() {
        tone(150, 95, 0.1, "square", 0.05, 0);
        tone(120, 72, 0.12, "triangle", 0.05, 0.09);
      },
      playEnvelopeDrop() {
        tone(140, 55, 0.16, "triangle", 0.08, 0);
        tone(220, 120, 0.07, "square", 0.025, 0.03);
      },
      playSealPeel() {
        tone(210, 390, 0.48, "triangle", 0.05, 0.08);
        tone(680, 320, 0.11, "square", 0.06, 0.85);
      },
      playVictory() {
        tone(392, 392, 0.14, "triangle", 0.08, 0);
        tone(523.25, 523.25, 0.14, "triangle", 0.08, 0.11);
        tone(659.25, 659.25, 0.16, "triangle", 0.085, 0.22);
        tone(783.99, 783.99, 0.34, "triangle", 0.09, 0.34);
      }
    };
  })();

  /* -------------------------------------------------------------------------
     1. Config Hydration & India-Time Countdown
     ------------------------------------------------------------------------- */
  function parseEventDate(value) {
    if (typeof value !== "string") return null;
    const parts = /^(\d{4}-\d{2}-\d{2})(?:T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(\.\d+)?)?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?)?$/.exec(value.trim());
    if (!parts) return null;
    const [, day, hour = "00", minute = "00", second = "00", fraction = "", zone = "+05:30"] = parts;
    const calendar = new Date(day);
    if (!Number.isFinite(+calendar) || calendar.toISOString().slice(0, 10) !== day) return null;
    return new Date(day + "T" + hour + ":" + minute + ":" + second + fraction + zone);
  }

  const eventStart = parseEventDate(config.date);

  function hydrateConfigContent() {
    setText("hero-title", config.eventName, "CodeCrown");
    const subtitle = [config.eventSubtitle || "Battle for the Crown", config.eventYear].filter(Boolean).join(" ");
    const title = (config.eventName || "CodeCrown") + ": " + subtitle;
    setText("hero-subtitle", subtitle);
    setText("footer-title", title);

    const organiser = config.organiser || "Club RUDRA";
    const institution = config.institution || "RV University";
    document.title = title + " | " + organiser + " / " + institution;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.content = title + " - an individual coding competition by " + organiser + ", " + institution;
    }

    const eventDate = eventStart
      ? eventStart.toLocaleString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "Asia/Kolkata",
          ...(config.date.includes("T") && { hour: "numeric", minute: "2-digit", timeZoneName: "short" })
        })
      : config.date;
    const deadline = config.registrationDeadline || "To be announced";
    setText("hero-date", eventDate, "To be announced");
    setText("join-date", eventDate, "To be announced");
    setText("join-deadline", deadline, "To be announced");
  }

  function initCountdown() {
    const timer = document.getElementById("hero-countdown");
    if (!timer || !eventStart) return;
    let timerId = 0;

    function tick() {
      clearTimeout(timerId);
      if (document.hidden) return;
      const remaining = eventStart - Date.now();
      timer.hidden = remaining <= 0;
      if (timer.hidden) return;
      const seconds = Math.ceil(remaining / 1000);
      const pad = (n) => String(n).padStart(2, "0");
      timer.textContent =
        "Starts in " +
        Math.floor(seconds / 86400) + "d " +
        pad(Math.floor(seconds / 3600) % 24) + "h " +
        pad(Math.floor(seconds / 60) % 60) + "m " +
        pad(seconds % 60) + "s";
      timerId = setTimeout(tick, remaining % 1000 || 1000);
    }

    document.addEventListener("visibilitychange", tick);
    tick();
  }

  /* -------------------------------------------------------------------------
     2. Shared Viewport Scheduler & Navigation
     ------------------------------------------------------------------------- */
  const viewportUpdates = [];
  let scoreFrame = null;
  let rafScheduled = 0;

  function scheduleViewport() {
    if (!rafScheduled && !document.hidden) {
      rafScheduled = requestAnimationFrame((now) => {
        rafScheduled = 0;
        viewportUpdates.forEach((fn) => fn());
        if (scoreFrame && scoreFrame(now)) {
          scheduleViewport();
        }
      });
    }
  }

  window.addEventListener("scroll", scheduleViewport, { passive: true });
  window.addEventListener("resize", scheduleViewport);

  function initNavigation() {
    const header = document.getElementById("site-header");
    const toggle = document.getElementById("nav-toggle");
    const nav = document.getElementById("primary-nav");
    if (!header) return;

    const links = Array.from(header.querySelectorAll(".nav-link"));
    const progress = header.querySelector(".scroll-progress");
    const sections = Array.from(document.querySelectorAll("main > section[id]"));
    let current = null;
    const HIDE_Y = 32;
    let headerHidden = false;

    function closeMenu() {
      if (!toggle || !nav) return;
      toggle.setAttribute("aria-expanded", "false");
      nav.classList.remove("is-open");
    }

    function syncHeader(initial) {
      const scrolled = window.scrollY > HIDE_Y;
      if (!initial && scrolled === headerHidden) return;
      headerHidden = scrolled;
      header.classList.toggle("is-hidden", scrolled);
      header.inert = scrolled;
      document.body.classList.toggle("is-scrolled", scrolled);
      if (scrolled) {
        closeMenu();
        if (!initial && !reducedMotionQuery.matches) {
          const ruler = document.getElementById("scroll-ruler");
          if (ruler) {
            ruler.classList.remove("is-waking");
            void ruler.offsetWidth;
            ruler.classList.add("is-waking");
          }
        }
      }
    }

    viewportUpdates.push(() => {
      syncHeader(false);
      const end = document.documentElement.scrollHeight - window.innerHeight;
      const fraction = clamp01(window.scrollY / Math.max(1, end));
      if (progress) progress.style.transform = "scaleX(" + fraction.toFixed(4) + ")";

      const marker = (headerHidden ? 0 : header.offsetHeight) + window.innerHeight * 0.28;
      let active = sections[0];
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= marker) active = section;
      }
      if (window.scrollY >= end - 4) active = sections[sections.length - 1];
      if (!active || active === current) return;
      current = active;
      links.forEach((link) => {
        const selected = link.hash === "#" + active.id;
        link.classList.toggle("is-active", selected);
        if (selected) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    });

    if (toggle && nav) {
      toggle.addEventListener("click", () => {
        const expanded = toggle.getAttribute("aria-expanded") === "true";
        toggle.setAttribute("aria-expanded", String(!expanded));
        nav.classList.toggle("is-open", !expanded);
      });
      links.forEach((link) => link.addEventListener("click", closeMenu));
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && nav.classList.contains("is-open")) {
          closeMenu();
          toggle.focus();
        }
      });
      document.addEventListener("click", (event) => {
        if (!header.contains(event.target)) closeMenu();
      });
      matchMedia("(min-width: 1081px)").addEventListener("change", closeMenu);
      header.addEventListener("focusout", (event) => {
        if (!header.contains(event.relatedTarget)) closeMenu();
      });
    }

    syncHeader(true);
  }

  /* -------------------------------------------------------------------------
     3. Scroll-Triggered Blur-to-Sharp Reveals + Edge Blur Veil
     ------------------------------------------------------------------------- */
  function initScrollBlurReveals() {
    const edgeVeil = document.getElementById("scroll-edge-blur");
    const reveals = Array.from(document.querySelectorAll("[data-reveal]"));

    if (!reducedMotionQuery.matches && reveals.length) {
      document.documentElement.classList.add("has-reveal");

      // Compute horizontal stagger inside [data-reveal-group]
      document.querySelectorAll("[data-reveal-group]").forEach((group) => {
        const gRect = group.getBoundingClientRect();
        const kids = Array.from(group.querySelectorAll("[data-reveal]"));
        kids.forEach((el, idx) => {
          const r = el.getBoundingClientRect();
          const frac = gRect.width > 0 ? clamp01((r.left - gRect.left) / gRect.width) : idx / Math.max(1, kids.length);
          el.style.setProperty("--reveal-delay", Math.round(frac * 180) + "ms");
        });
      });

      const syncReveals = () => {
        const vh = window.innerHeight || 900;
        for (let i = 0; i < reveals.length; i++) {
          const el = reveals[i];
          const rect = el.getBoundingClientRect();
          if (rect.bottom < -40) {
            el.classList.remove("is-revealed");
            el.setAttribute("data-reveal-dir", "up");
          } else if (rect.top > vh + 40) {
            el.classList.remove("is-revealed");
            el.setAttribute("data-reveal-dir", "down");
          } else if (rect.top < vh * 0.94 && rect.bottom > 36) {
            el.classList.add("is-revealed");
          }
        }
      };

      if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver(() => {
          syncReveals();
        }, { threshold: [0, 0.04], rootMargin: "40px 0px 40px 0px" });
        reveals.forEach((el) => io.observe(el));
      }

      viewportUpdates.push(syncReveals);
      syncReveals();
    }

    if (edgeVeil) {
      viewportUpdates.push(() => {
        const distFromBottom = document.documentElement.scrollHeight - (window.scrollY + window.innerHeight);
        edgeVeil.style.opacity = window.scrollY < 40 || distFromBottom < 120 ? "0" : "1";
      });
    }
  }

  /* -------------------------------------------------------------------------
     4. Vertical Zooming Scroll Ruler Slider (getartcraft.com/apps inspired)
     ------------------------------------------------------------------------- */
  let forcedRulerZoom = false;

  function initScrollRuler() {
    const ruler = document.getElementById("scroll-ruler");
    const track = document.getElementById("ruler-track");
    const bracket = document.getElementById("ruler-bracket");
    const ghost = document.getElementById("ruler-ghost");
    const flagsWrap = document.getElementById("ruler-flags");
    const needle = document.getElementById("ruler-needle");
    if (!ruler || !track || !flagsWrap || !needle) return;

    const digitStrips = Array.from(ruler.querySelectorAll(".odo-strip"));
    const SECTION_DEFS = [
      { id: "home", label: "CROWN", name: "The Crown" },
      { id: "manifesto", label: "BATTLE", name: "The Battle" },
      { id: "armies", label: "HOUSES", name: "The Houses" },
      { id: "quest", label: "ARENAS", name: "Four Arenas" },
      { id: "chests", label: "TRIALS", name: "Trials" },
      { id: "decree", label: "LAWS", name: "The Laws" },
      { id: "join", label: "ENLIST", name: "Enlist" },
      { id: "hall-of-honour", label: "BOARD", name: "Standings" },
      { id: "thrones", label: "THRONES", name: "Four Thrones" }
    ];
    const nowEl = document.getElementById("ruler-now");
    let lastActiveIdx = -1;
    let nowTimer = 0;

    function showSectionName(name) {
      if (!nowEl) return;
      nowEl.textContent = "";
      Array.from(name).forEach((ch, i) => {
        const span = document.createElement("span");
        span.className = "ruler-now-char";
        span.style.setProperty("--i", String(i));
        span.textContent = ch;
        nowEl.appendChild(span);
      });
      nowEl.classList.remove("is-visible");
      void nowEl.offsetWidth;
      nowEl.classList.add("is-visible");
      clearTimeout(nowTimer);
      nowTimer = setTimeout(() => nowEl.classList.remove("is-visible"), 2200);
    }

    // Build 51 tick marks (0%..100% every 2%)
    const ticks = [];
    const tickFrag = document.createDocumentFragment();
    for (let pct = 0; pct <= 100; pct += 2) {
      const major = pct % 10 === 0;
      const tickEl = document.createElement("div");
      tickEl.className = "ruler-tick" + (major ? " ruler-tick--major" : "");
      const bar = document.createElement("span");
      bar.className = "ruler-tick-bar";
      bar.style.width = major ? "20px" : "10px";
      tickEl.appendChild(bar);
      if (major) {
        const lbl = document.createElement("span");
        lbl.className = "ruler-tick-label";
        lbl.textContent = String(pct);
        tickEl.appendChild(lbl);
      }
      tickFrag.appendChild(tickEl);
      ticks.push({ pct, major, el: tickEl, bar });
    }
    track.textContent = "";
    track.appendChild(tickFrag);

    // Build section jump flags
    const flags = [];
    const flagFrag = document.createDocumentFragment();
    SECTION_DEFS.forEach((def) => {
      const sec = document.getElementById(def.id);
      if (!sec) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ruler-flag";
      btn.textContent = def.label;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        smoothScrollTo(def.id === "home" ? 0 : Math.max(0, sec.offsetTop - 16));
      });
      flagFrag.appendChild(btn);
      flags.push({ id: def.id, name: def.name, sec, btn, anchor: 0 });
    });
    flagsWrap.textContent = "";
    flagsWrap.appendChild(flagFrag);

    const fineMq = window.matchMedia("(min-width: 1024px)");
    const mobileChip = document.getElementById("mobile-chapter");
    const mobileChipName = document.getElementById("mobile-chapter-name");
    const mobileChipPct = document.getElementById("mobile-chapter-pct");
    const mobileChipBar = document.getElementById("mobile-chapter-bar");
    const mobileDrawer = document.getElementById("mobile-chapter-drawer");
    const mobileBackdrop = document.getElementById("mobile-chapter-backdrop");
    const mobileClose = document.getElementById("mobile-chapter-close");
    const mobileList = document.getElementById("mobile-chapter-list");
    const mobileButtons = [];

    if (mobileList) {
      const mFrag = document.createDocumentFragment();
      SECTION_DEFS.forEach((def) => {
        const sec = document.getElementById(def.id);
        if (!sec) return;
        const mBtn = document.createElement("button");
        mBtn.type = "button";
        mBtn.className = "mobile-chapter-item";
        mBtn.textContent = def.label;
        mBtn.addEventListener("click", () => {
          closeMobileDrawer();
          smoothScrollTo(def.id === "home" ? 0 : Math.max(0, sec.offsetTop - 16));
        });
        mFrag.appendChild(mBtn);
        mobileButtons.push(mBtn);
      });
      mobileList.textContent = "";
      mobileList.appendChild(mFrag);
    }

    function openMobileDrawer() {
      if (!mobileDrawer || !mobileChip) return;
      mobileDrawer.hidden = false;
      mobileChip.setAttribute("aria-expanded", "true");
      mobileClose?.focus();
    }

    function closeMobileDrawer() {
      if (!mobileDrawer || !mobileChip) return;
      mobileDrawer.hidden = true;
      mobileChip.setAttribute("aria-expanded", "false");
    }

    if (mobileChip && mobileDrawer) {
      mobileChip.addEventListener("click", () => {
        if (mobileDrawer.hidden) openMobileDrawer();
        else closeMobileDrawer();
      });
      mobileBackdrop?.addEventListener("click", closeMobileDrawer);
      mobileClose?.addEventListener("click", () => {
        closeMobileDrawer();
        mobileChip.focus();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !mobileDrawer.hidden) {
          closeMobileDrawer();
          mobileChip.focus();
        }
      });
    }

    const EDGE_PAD = 24;
    let lastScrollY = window.scrollY;
    let smoothVel = 0;
    let prevPct = -1;
    let prevDigits = [-1, -1, -1];
    let zoomIntent = false;
    let zoomTimer = 0;
    let zoomP = 0;
    let dragging = false;
    let dragStartY = 0;
    let dragMoved = 0;
    let scrollAnim = 0;
    let lastRailH = 0;

    function smoothScrollTo(targetY) {
      if (scrollAnim) cancelAnimationFrame(scrollAnim);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const endY = Math.max(0, Math.min(maxScroll, targetY));
      if (reducedMotionQuery.matches) {
        window.scrollTo(0, endY);
        return;
      }
      const startY = window.scrollY;
      const dist = endY - startY;
      if (Math.abs(dist) < 2) return;
      const dur = 420 + Math.min(480, Math.abs(dist) * 0.14);
      const t0 = performance.now();
      function step(now) {
        const p = clamp01((now - t0) / dur);
        window.scrollTo({ top: startY + dist * easeOutExpo(p), behavior: "instant" });
        if (p < 1) scrollAnim = requestAnimationFrame(step);
        else scrollAnim = 0;
      }
      scrollAnim = requestAnimationFrame(step);
    }

    function measure() {
      const docH = Math.max(1, document.documentElement.scrollHeight);
      const railH = Math.max(120, ruler.clientHeight);
      lastRailH = railH;
      const span = Math.max(40, railH - EDGE_PAD * 2);
      flags.forEach((f) => {
        const top = f.sec.getBoundingClientRect().top + window.scrollY;
        f.anchor = top;
        const frac = clamp01(top / Math.max(1, docH - window.innerHeight));
        f.btn.style.top = (EDGE_PAD + frac * span).toFixed(1) + "px";
      });
    }

    function yToScroll(clientY) {
      const rect = ruler.getBoundingClientRect();
      const span = Math.max(40, rect.height - EDGE_PAD * 2);
      const frac = clamp01((clientY - rect.top - EDGE_PAD) / span);
      return frac * Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    }

    function tickLoop(now) {
      const docH = Math.max(1, document.documentElement.scrollHeight);
      const vh = window.innerHeight;
      const maxScroll = Math.max(1, docH - vh);
      const sy = window.scrollY;
      const frac = clamp01(sy / maxScroll);
      const pctInt = Math.round(frac * 100);

      // Active section tracking shared by desktop ruler & mobile chip
      const marker = sy + vh * 0.3;
      let activeIdx = 0;
      for (let i = 0; i < flags.length; i++) {
        if (flags[i].anchor <= marker) activeIdx = i;
      }
      if (sy >= maxScroll - 4) activeIdx = flags.length - 1;

      if (mobileChip) {
        mobileChip.classList.toggle("is-shown", sy > 32);
        if (mobileChipPct) mobileChipPct.textContent = String(pctInt) + "%";
        if (mobileChipBar) mobileChipBar.style.transform = "scaleX(" + frac.toFixed(4) + ")";
        mobileButtons.forEach((b, idx) => b.classList.toggle("is-active", idx === activeIdx));
      }

      if (fineMq.matches) {
        const railH = Math.max(120, ruler.clientHeight);
        const span = Math.max(40, railH - EDGE_PAD * 2);
        if (Math.abs(railH - lastRailH) > 0.5) {
          lastRailH = railH;
          flags.forEach((f) => {
            f.btn.style.top = (EDGE_PAD + clamp01(f.anchor / maxScroll) * span).toFixed(1) + "px";
          });
        }

        // Smooth scroll velocity
        const rawVel = sy - lastScrollY;
        lastScrollY = sy;
        smoothVel += (rawVel - smoothVel) * 0.22;
        const velFactor = clamp01(Math.abs(smoothVel) / 42);

        // Zoom transition
        const targetZoom = forcedRulerZoom || zoomIntent || dragging ? 1 : 0;
        zoomP += (targetZoom - zoomP) * 0.18;
        if (Math.abs(zoomP - targetZoom) < 0.004) zoomP = targetZoom;
        ruler.classList.toggle("is-zoomed", zoomP > 0.25);

        // Needle & odometer
        const needleY = EDGE_PAD + frac * span;
        needle.style.transform = "translate3d(0," + needleY.toFixed(1) + "px,0)";
        if (pctInt !== prevPct) {
          prevPct = pctInt;
          ruler.setAttribute("aria-valuenow", String(pctInt));
          const s = String(pctInt).padStart(3, "0");
          for (let i = 0; i < 3; i++) {
            const d = Number(s[i]);
            if (d !== prevDigits[i] && digitStrips[i]) {
              prevDigits[i] = d;
              digitStrips[i].style.transform = "translateY(-" + d + "em)";
            }
          }
        }

        // Viewport minimap bracket
        if (bracket) {
          const bTop = EDGE_PAD + (sy / docH) * span;
          const bH = Math.max(18, (vh / docH) * span);
          bracket.style.transform = "translate3d(0," + bTop.toFixed(1) + "px,0)";
          bracket.style.height = bH.toFixed(1) + "px";
          bracket.style.opacity = String(zoomP.toFixed(3));
        }

        // Morph ticks between 1:1 viewport window & zoomed full-page minimap + velocity stretch
        const drift = EDGE_PAD - frac * (EDGE_PAD * 2);
        const focusDocY = frac * docH;
        for (let i = 0; i < ticks.length; i++) {
          const t = ticks[i];
          const docY = (t.pct / 100) * docH;
          const y1 = docY - sy + drift;
          const yZoom = EDGE_PAD + (t.pct / 100) * span;
          const y = y1 + (yZoom - y1) * zoomP;
          t.el.style.transform = "translate3d(0," + y.toFixed(1) + "px,0)";

          const dist = Math.abs(docY - focusDocY);
          const near = Math.max(0, 1 - dist / 460);
          const stretch = 1 + velFactor * near * near * 1.15;
          t.bar.style.transform = "scaleX(" + stretch.toFixed(3) + ")";
          if (velFactor > 0.14 && near > 0.45) {
            t.bar.style.backgroundColor = "#00E5FF";
          } else {
            t.bar.style.backgroundColor = "";
          }
        }

        flags.forEach((f, idx) => {
          f.btn.classList.toggle("is-active", idx === activeIdx);
        });
      }

      if (activeIdx !== lastActiveIdx) {
        const isFirst = lastActiveIdx === -1;
        lastActiveIdx = activeIdx;
        if (flags[activeIdx]) {
          if (!isFirst && fineMq.matches) showSectionName(flags[activeIdx].name);
          if (mobileChipName) {
            mobileChipName.textContent = flags[activeIdx].name;
            if (!isFirst && !reducedMotionQuery.matches) {
              mobileChipName.classList.remove("is-flipping");
              void mobileChipName.offsetWidth;
              mobileChipName.classList.add("is-flipping");
            }
          }
        }
      }
      requestAnimationFrame(tickLoop);
    }

    ruler.addEventListener("pointerenter", () => {
      clearTimeout(zoomTimer);
      zoomTimer = setTimeout(() => { zoomIntent = true; }, 80);
    });
    ruler.addEventListener("pointerleave", () => {
      clearTimeout(zoomTimer);
      if (ghost) ghost.style.opacity = "0";
      if (!dragging) zoomTimer = setTimeout(() => { zoomIntent = false; }, 140);
    });
    ruler.addEventListener("pointermove", (e) => {
      const rect = ruler.getBoundingClientRect();
      if (ghost) {
        const y = Math.max(EDGE_PAD, Math.min(rect.height - EDGE_PAD, e.clientY - rect.top));
        ghost.style.transform = "translate3d(0," + y.toFixed(1) + "px,0)";
        ghost.style.opacity = "1";
      }
      if (dragging) {
        dragMoved = Math.max(dragMoved, Math.abs(e.clientY - dragStartY));
        window.scrollTo({ top: yToScroll(e.clientY), behavior: "instant" });
      }
    });
    ruler.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".ruler-flag")) return;
      dragging = true;
      dragStartY = e.clientY;
      dragMoved = 0;
      try { ruler.setPointerCapture?.(e.pointerId); } catch (_) {}
    });
    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      if (dragMoved <= 4) smoothScrollTo(yToScroll(e.clientY));
      const rect = ruler.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right) {
        zoomIntent = false;
        if (ghost) ghost.style.opacity = "0";
      }
    };
    ruler.addEventListener("pointerup", endDrag);
    ruler.addEventListener("pointercancel", endDrag);

    // Keyboard controls for accessible scroll ruler scrubbing
    ruler.addEventListener("keydown", (e) => {
      const vh = window.innerHeight || 800;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
      if (e.key === "ArrowDown") {
        e.preventDefault();
        window.scrollTo({ top: Math.min(maxScroll, window.scrollY + Math.round(vh * 0.18)), behavior: "instant" });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        window.scrollTo({ top: Math.max(0, window.scrollY - Math.round(vh * 0.18)), behavior: "instant" });
      } else if (e.key === "PageDown") {
        e.preventDefault();
        smoothScrollTo(window.scrollY + Math.round(vh * 0.85));
      } else if (e.key === "PageUp") {
        e.preventDefault();
        smoothScrollTo(window.scrollY - Math.round(vh * 0.85));
      } else if (e.key === "Home") {
        e.preventDefault();
        smoothScrollTo(0);
      } else if (e.key === "End") {
        e.preventDefault();
        smoothScrollTo(maxScroll);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        forcedRulerZoom = !forcedRulerZoom;
        zoomIntent = forcedRulerZoom;
        ruler.classList.toggle("is-zoomed", forcedRulerZoom);
      } else if (e.key === "Escape") {
        forcedRulerZoom = false;
        zoomIntent = false;
        ruler.classList.remove("is-zoomed");
        ruler.focus();
      }
    });

    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure);
    setTimeout(measure, 450);
    setTimeout(measure, 1400);
    measure();
    requestAnimationFrame(tickLoop);
  }

  /* -------------------------------------------------------------------------
     5. Hero — Volumetric Glowing 3D Particle Crown + Adaptive FPS
     ------------------------------------------------------------------------- */
  let crownStatsFn = () => ({ total: 0, activeCount: 0 });

  function initHeroCrown() {
    const hero = document.getElementById("home");
    const canvas = document.getElementById("hero-crown-canvas");
    if (!hero || !canvas) return;
    const ctx = canvas.getContext("2d");

    // Pre-rendered radial glow sprites for cheap additive bloom
    function makeGlowSprite(hex) {
      const c = document.createElement("canvas");
      c.width = 64; c.height = 64;
      const g = c.getContext("2d");
      const grad = g.createRadialGradient(32, 32, 1, 32, 32, 32);
      grad.addColorStop(0, "#FAF8F2");
      grad.addColorStop(0.28, hex);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      return c;
    }
    const glowGold = makeGlowSprite("#FFD028");
    const glowCyan = makeGlowSprite("#00E5FF");
    const glowCrim = makeGlowSprite("#FF234B");

    let cw = 1200, ch = 720, dpr = 1;
    let visible = true, rafId = 0;
    let yaw = 0.28, spinImpulse = 0;
    let tiltX = 0.22, targetTiltX = 0.22, targetYawBias = 0;
    const pointer = { x: -9999, y: -9999, active: false };
    const shock = { active: false, r: 0, cx: 0, cy: 0 };
    const particles = [];
    const glowAnchors = [];
    let activeCount = 0;
    let frameTimes = [];
    let lastFrameAt = 0;

    function seedCrown() {
      particles.length = 0;
      glowAnchors.length = 0;
      const isNarrow = cw < 640;
      const lowCores = (navigator.hardwareConcurrency || 8) <= 4;
      const total = isNarrow ? (lowCores ? 2000 : 2800) : 6200;

      for (let i = 0; i < total; i++) {
        let bx = 0, by = 0, bz = 0;
        let color = "#FFD028";
        let sz = 1.35 + Math.random() * 2.2;
        let alpha = 0.62 + Math.random() * 0.38;
        const rPick = Math.random();

        if (rPick < 0.38) {
          // Double-ridge solid gold circlet band with faceted crimson & cyan jewel clusters
          const ang = Math.random() * Math.PI * 2;
          const bandY = 0.38 + (Math.random() - 0.5) * 0.36;
          const onRidge = Math.abs(Math.abs(bandY - 0.38) - 0.145) < 0.032;
          const rad = 1.0 + (onRidge ? 0.075 : 0) + (Math.random() - 0.5) * 0.07;
          bx = Math.cos(ang) * rad;
          bz = Math.sin(ang) * rad;
          by = bandY;

          const seg = (Math.PI * 2) / 5;
          const ph = ((ang % seg) + seg) % seg;
          if (Math.abs(bandY - 0.38) < 0.09 && Math.abs(ph - seg * 0.5) < 0.18) {
            const idx = Math.floor(ang / seg) % 2;
            color = idx === 0 ? "#00E5FF" : "#FF234B";
            if (Math.abs(ph - seg * 0.5) < 0.055 && Math.abs(bandY - 0.38) < 0.035) color = "#FAF8F2";
            sz = 2.1 + Math.random() * 2.0;
            alpha = 0.96;
          } else if (onRidge) {
            color = Math.random() < 0.32 ? "#FAF8F2" : "#FFD028";
            sz = 1.7 + Math.random() * 1.6;
          } else if (Math.random() < 0.12) {
            color = "#FAF8F2";
          }
        } else if (rPick < 0.80) {
          // 5 solid area-filled royal spires + bright bevel edges
          const spireIdx = Math.floor(Math.random() * 5);
          const baseAng = (spireIdx / 5) * Math.PI * 2;
          const t = 1 - Math.sqrt(Math.random());
          const halfSpan = (1 - t) * 0.55;
          const ang = baseAng + (Math.random() * 2 - 1) * halfSpan;
          const peakH = spireIdx === 0 ? 1.44 : 1.12 + (spireIdx % 2) * 0.14;
          const rad = 1.0 + t * 0.10 + (Math.random() - 0.5) * 0.04;
          bx = Math.cos(ang) * rad;
          bz = Math.sin(ang) * rad;
          by = 0.22 - t * peakH;
          const onRim = Math.abs(Math.abs(ang - baseAng) - halfSpan) < 0.045;
          if (t > 0.90 || onRim) {
            color = Math.random() < 0.62 ? "#FAF8F2" : "#FFD028";
            sz = 1.85 + Math.random() * 1.65;
            alpha = 0.96;
          } else if (Math.random() < 0.14) {
            color = "#00E5FF";
          } else if (Math.random() < 0.08) {
            color = "#FF234B";
          } else {
            color = "#FFD028";
          }
        } else if (rPick < 0.90) {
          // 5 packed finial orb spheres + central summit diamond-cross finial
          if (Math.random() < 0.16) {
            // Central apex finial
            const ax = (Math.random() - 0.5) * 0.18;
            const ay = -0.96 + (Math.random() - 0.5) * 0.22;
            const az = (Math.random() - 0.5) * 0.18;
            bx = ax; by = ay; bz = az;
            color = Math.random() < 0.45 ? "#00E5FF" : "#FAF8F2";
            sz = 1.9 + Math.random() * 1.9;
            alpha = 0.98;
          } else {
            const spireIdx = Math.floor(Math.random() * 5);
            const ang = (spireIdx / 5) * Math.PI * 2;
            const peakH = spireIdx === 0 ? 1.44 : 1.12 + (spireIdx % 2) * 0.14;
            const u = Math.random() * Math.PI * 2;
            const v = Math.acos(2 * Math.random() - 1);
            const orbR = Math.pow(Math.random(), 0.5) * 0.125;
            bx = Math.cos(ang) * 1.10 + orbR * Math.sin(v) * Math.cos(u);
            by = 0.22 - peakH - 0.07 + orbR * Math.cos(v);
            bz = Math.sin(ang) * 1.10 + orbR * Math.sin(v) * Math.sin(u);
            color = spireIdx % 2 === 0 ? "#00E5FF" : "#FFD028";
            if (Math.random() < 0.36) color = "#FAF8F2";
            sz = 1.9 + Math.random() * 1.9;
            alpha = 0.96;
          }
        } else {
          // Inner lattice ribs + orbiting halo sparks
          if (Math.random() < 0.55) {
            const archIdx = Math.floor(Math.random() * 5);
            const ang = (archIdx / 5) * Math.PI * 2 + (Math.random() - 0.5) * 0.06;
            const t = Math.random();
            const rad = (1 - t) * 0.98;
            bx = Math.cos(ang) * rad;
            bz = Math.sin(ang) * rad;
            by = 0.16 - Math.sin(t * Math.PI * 0.5) * 1.05;
            color = Math.random() < 0.45 ? "#00E5FF" : "#FFD028";
            sz = 1.3 + Math.random() * 1.4;
          } else {
            const ang = Math.random() * Math.PI * 2;
            const rad = 1.28 + Math.random() * 0.72;
            bx = Math.cos(ang) * rad;
            bz = Math.sin(ang) * rad;
            by = -0.30 + (Math.random() - 0.5) * 1.65;
            color = Math.random() < 0.42 ? "#00E5FF" : Math.random() < 0.68 ? "#FF234B" : "#FFD028";
            sz = 1.2 + Math.random() * 2.2;
            alpha = 0.45 + Math.random() * 0.48;
          }
        }

        particles.push({ bx, by, bz, ox: 0, oy: 0, vx: 0, vy: 0, sz, alpha, color, flash: 0 });
      }

      // Fisher-Yates shuffle so adaptive FPS throttling preserves crown silhouette evenly
      for (let i = particles.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = particles[i];
        particles[i] = particles[j];
        particles[j] = tmp;
      }

      // Pre-compute glowing focal anchors (5 spire tips + 5 band jewels + 1 apex + core aura)
      const seg = (Math.PI * 2) / 5;
      for (let s = 0; s < 5; s++) {
        const ang = s * seg;
        const peakH = s === 0 ? 1.44 : 1.12 + (s % 2) * 0.14;
        glowAnchors.push({
          bx: Math.cos(ang) * 1.10,
          by: 0.22 - peakH - 0.07,
          bz: Math.sin(ang) * 1.10,
          spr: s % 2 === 0 ? glowCyan : glowGold,
          size: 92,
          alpha: 0.58
        });
        const jAng = ang + seg * 0.5;
        glowAnchors.push({
          bx: Math.cos(jAng) * 1.06,
          by: 0.38,
          bz: Math.sin(jAng) * 1.06,
          spr: s % 2 === 0 ? glowCyan : glowCrim,
          size: 64,
          alpha: 0.52
        });
      }
      glowAnchors.push({ bx: 0, by: -0.96, bz: 0, spr: glowCyan, size: 108, alpha: 0.52 });
      glowAnchors.push({ bx: 0, by: -0.1, bz: 0, spr: glowGold, size: 280, alpha: 0.18 });

      activeCount = particles.length;
      frameTimes = [];
    }

    crownStatsFn = () => ({ total: particles.length, activeCount });

    function resize() {
      cw = Math.max(300, hero.clientWidth);
      ch = Math.max(460, hero.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(cw * dpr);
      canvas.height = Math.floor(ch * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedCrown();
      render(performance.now());
    }

    function blast(cx, cy) {
      shock.active = true;
      shock.r = 16;
      shock.cx = cx !== undefined ? cx : cw * (cw < 860 ? 0.5 : 0.72);
      shock.cy = cy !== undefined ? cy : ch * (cw < 860 ? 0.27 : 0.45);
      spinImpulse += 0.052;
      sfx.playShock();
      if (reducedMotionQuery.matches) render(performance.now());
      else start();
    }

    function render(now) {
      if (lastFrameAt && !reducedMotionQuery.matches && visible) {
        const dt = now - lastFrameAt;
        if (dt > 0 && dt < 200) {
          frameTimes.push(dt);
          if (frameTimes.length >= 30) {
            const avg = frameTimes.reduce((s, v) => s + v, 0) / frameTimes.length;
            frameTimes.length = 0;
            if (avg > 26 && activeCount > 1200) {
              activeCount = Math.max(1200, Math.floor(activeCount * 0.72));
            }
          }
        }
      }
      lastFrameAt = now;

      ctx.fillStyle = "#06060C";
      ctx.fillRect(0, 0, cw, ch);

      if (!reducedMotionQuery.matches) {
        yaw += 0.0055 + spinImpulse;
        spinImpulse *= 0.94;
        tiltX += (targetTiltX - tiltX) * 0.08;
      }

      const angY = yaw + targetYawBias;
      const cosY = Math.cos(angY), sinY = Math.sin(angY);
      const cosX = Math.cos(tiltX), sinX = Math.sin(tiltX);
      const isNarrow = cw < 860;
      const scale = Math.min(cw, ch) * (isNarrow ? 0.235 : 0.285);
      const centerX = cw * (isNarrow ? 0.5 : 0.72);
      const centerY = ch * (isNarrow ? 0.25 : 0.48);

      if (shock.active) {
        shock.r += 26;
        if (shock.r > Math.max(cw, ch) * 0.92) shock.active = false;
      }

      // Draw volumetric radial bloom anchors behind & through the crown
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < glowAnchors.length; i++) {
        const a = glowAnchors[i];
        const x1 = a.bx * cosY - a.bz * sinY;
        const z1 = a.bx * sinY + a.bz * cosY;
        const y2 = a.by * cosX - z1 * sinX;
        const z2 = a.by * sinX + z1 * cosX;
        const persp = 3.7 / (3.7 + z2);
        const sx = centerX + x1 * scale * persp;
        const sy = centerY + y2 * scale * persp;
        const size = a.size * persp * (isNarrow ? 0.72 : 1.0);
        ctx.globalAlpha = a.alpha * Math.max(0.45, Math.min(1, persp));
        ctx.drawImage(a.spr, sx - size * 0.5, sy - size * 0.5, size, size);
      }
      ctx.restore();

      // Compute projection + depth-sort active particles back-to-front
      const count = activeCount;
      const projected = new Array(count);
      for (let i = 0; i < count; i++) {
        const p = particles[i];
        const x1 = p.bx * cosY - p.bz * sinY;
        const z1 = p.bx * sinY + p.bz * cosY;
        const y2 = p.by * cosX - z1 * sinX;
        const z2 = p.by * sinX + z1 * cosX;
        const persp = 3.7 / (3.7 + z2);
        const sx = centerX + x1 * scale * persp;
        const sy = centerY + y2 * scale * persp;

        if (pointer.active && !reducedMotionQuery.matches) {
          const dx = sx + p.ox - pointer.x;
          const dy = sy + p.oy - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 14400 && d2 > 1) {
            const d = Math.sqrt(d2);
            const f = (120 - d) * 0.072;
            p.vx += (dx / d) * f + (-dy / d) * f * 0.32;
            p.vy += (dy / d) * f + (dx / d) * f * 0.32;
            p.flash = 1;
          }
        }

        if (shock.active) {
          const dx = sx + p.ox - shock.cx;
          const dy = sy + p.oy - shock.cy;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          if (Math.abs(d - shock.r) < 42) {
            p.vx += (dx / d) * 5.2;
            p.vy += (dy / d) * 5.2;
            p.flash = 1;
          }
        }

        p.vx *= 0.87;
        p.vy *= 0.87;
        p.ox = (p.ox + p.vx) * 0.89;
        p.oy = (p.oy + p.vy) * 0.89;
        p.flash *= 0.9;

        projected[i] = { p, x: sx + p.ox, y: sy + p.oy, z: z2, persp };
      }

      projected.sort((a, b) => b.z - a.z);

      for (let i = 0; i < count; i++) {
        const item = projected[i];
        const p = item.p;
        const depthAlpha = Math.max(0.24, Math.min(1, (item.persp - 0.56) * 1.48)) * p.alpha;
        const r = p.sz * item.persp;
        ctx.globalAlpha = depthAlpha;
        ctx.fillStyle = p.flash > 0.32 ? "#00E5FF" : p.color;
        ctx.fillRect(item.x - r * 0.5, item.y - r * 0.5, r, r);
      }

      if (shock.active) {
        ctx.globalAlpha = Math.max(0, 1 - shock.r / (Math.max(cw, ch) * 0.72));
        ctx.strokeStyle = "#FFD028";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(shock.cx, shock.cy, shock.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function loop(now) {
      rafId = 0;
      if (!visible || document.hidden || reducedMotionQuery.matches) return;
      render(now);
      rafId = requestAnimationFrame(loop);
    }

    function start() {
      if (!rafId && visible && !document.hidden && !reducedMotionQuery.matches) {
        rafId = requestAnimationFrame(loop);
      }
    }

    hero.addEventListener("pointermove", (e) => {
      const rect = hero.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
      const nx = pointer.x / Math.max(1, rect.width) - 0.5;
      const ny = pointer.y / Math.max(1, rect.height) - 0.5;
      targetTiltX = 0.22 + ny * 0.34;
      targetYawBias = nx * 0.36;
    });
    hero.addEventListener("pointerleave", () => {
      pointer.active = false;
      targetTiltX = 0.22;
      targetYawBias = 0;
    });
    canvas.addEventListener("click", (e) => {
      const rect = canvas.getBoundingClientRect();
      blast(e.clientX - rect.left, e.clientY - rect.top);
    });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible) start();
      }, { threshold: 0.02 }).observe(hero);
    }

    document.addEventListener("visibilitychange", start);
    window.addEventListener("resize", resize);
    resize();
    start();
  }

  /* -------------------------------------------------------------------------
     6. The Battle — Live Pretext Text Wrap Around Interactive 3D Sculpture
     ------------------------------------------------------------------------- */
  let pretextReady = false;
  let pretextLinesLast = 0;

  function initPretextMonument() {
    const wrap = document.getElementById("monument-wrap");
    const canvas = document.getElementById("monument-canvas");
    const srCopy = document.getElementById("monument-sr-copy");
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");

    const COPY_LEFT =
      "Four crowns sit open while every coder races the same clock at RV University. " +
      "CodeCrown cuts the boring stuff and puts pure pressure on the screen. " +
      "The Elders bring third and fourth years in crimson and gold. The Heirs bring first and second years in cobalt and cyan. " +
      "House colors light up the room, yet every score belongs to one solo player alone. " +
      "The Outer Gate opens with Code Crunch: ten MCQs on output prediction, loops, Big-O, stacks and queues for ten points. " +
      "The Training Grounds follow with Warm-Up Sprint on arrays and strings for fifteen points.";

    const COPY_RIGHT =
      "The Cursed Forge cranks up the heat with Bug Hunt: one debugging problem worth twenty points. " +
      "The Throne Citadel closes the climb with The Grand Decider: two DSA problems worth fifty-five points, split twenty-five and thirty. " +
      "Between coding gates, physical trials hand out four punch shapes: Star, Shield, Lion and Crown. " +
      "Every player gets one two-minute Oracle lifeline for conceptual help, never a solution and never a game punch. " +
      "Ties break by lowest submission time, fewest penalties, and task sheet check. When the timer dies, four champions stand.";

    if (srCopy) srCopy.textContent = COPY_LEFT + " " + COPY_RIGHT;

    function buildShape(name) {
      if (name === "spire") {
        return {
          verts: [
            [0, -1.42, 0],
            [-0.48, -0.34, -0.48], [0.48, -0.34, -0.48],
            [0.48, -0.34, 0.48], [-0.48, -0.34, 0.48],
            [-0.86, 1.05, -0.68], [0.86, 1.05, -0.68],
            [0.86, 1.05, 0.68], [-0.86, 1.05, 0.68]
          ],
          edges: [
            [0,1],[0,2],[0,3],[0,4],
            [1,2],[2,3],[3,4],[4,1],
            [1,5],[2,6],[3,7],[4,8],
            [5,6],[6,7],[7,8],[8,5],
            [0,6],[2,8]
          ],
          faces: [[0,1,2],[0,2,3],[0,3,4],[0,4,1],[1,2,6,5],[2,3,7,6],[3,4,8,7],[4,1,5,8]]
        };
      }
      if (name === "gem") {
        return {
          verts: [
            [0, -1.4, 0],
            [0.95, 0, 0], [0, 0, 0.95], [-0.95, 0, 0], [0, 0, -0.95],
            [0, 1.4, 0]
          ],
          edges: [
            [0,1],[0,2],[0,3],[0,4],
            [5,1],[5,2],[5,3],[5,4],
            [1,2],[2,3],[3,4],[4,1]
          ],
          faces: [
            [0,1,2],[0,2,3],[0,3,4],[0,4,1],
            [5,2,1],[5,3,2],[5,4,3],[5,1,4]
          ]
        };
      }
      // Crown monolith
      const verts = [], edges = [], faces = [];
      const n = 10;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const rBot = 0.88;
        const rTop = i % 2 === 0 ? 1.05 : 0.84;
        const yTop = i % 2 === 0 ? -0.96 : -0.24;
        verts.push([Math.cos(a) * rBot, 0.66, Math.sin(a) * rBot]);
        verts.push([Math.cos(a) * rTop, yTop, Math.sin(a) * rTop]);
      }
      for (let i = 0; i < n; i++) {
        const b0 = i * 2, t0 = i * 2 + 1;
        const b1 = ((i + 1) % n) * 2, t1 = ((i + 1) % n) * 2 + 1;
        edges.push([b0, b1], [t0, t1], [b0, t0]);
        faces.push([b0, b1, t1, t0]);
      }
      return { verts, edges, faces };
    }

    const SHAPE_ORDER = ["crown", "spire", "gem"];
    const shapes = {
      crown: buildShape("crown"),
      spire: buildShape("spire"),
      gem: buildShape("gem")
    };

    let shapeIdx = 0;
    let mw = 1180, mh = 500, dpr = 1;
    let fontSize = 16.5, lineHeight = 26, fontSpec = "";
    let prepLeft = null, prepRight = null, prepCombined = null;
    let yaw = 0.45, pitch = 0.28, velYaw = 0, velPitch = 0;
    let dragging = false, moved = 0, lastPx = 0, lastPy = 0;
    let pulse = 0;
    let visible = true, rafId = 0;

    function prepareText() {
      const w = wrap.clientWidth || 1000;
      if (w < 640) { fontSize = 12.8; lineHeight = 19.5; }
      else if (w < 860) { fontSize = 15; lineHeight = 24; }
      else { fontSize = 16.5; lineHeight = 26.5; }
      fontSpec = "600 " + fontSize + 'px "Bricolage Grotesque", system-ui, sans-serif';
      if (window.Pretext) {
        window.Pretext.clearCache();
        prepLeft = window.Pretext.prepareWithSegments(COPY_LEFT, fontSpec);
        prepRight = window.Pretext.prepareWithSegments(COPY_RIGHT, fontSpec);
        prepCombined = window.Pretext.prepareWithSegments(COPY_LEFT + " " + COPY_RIGHT, fontSpec);
        pretextReady = true;
      }
    }

    function resize() {
      mw = Math.max(280, Math.floor(wrap.clientWidth));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      mh = mw < 640 ? 800 : mw < 720 ? 640 : mw < 960 ? 540 : 490;
      canvas.width = Math.floor(mw * dpr);
      canvas.height = Math.floor(mh * dpr);
      canvas.style.width = mw + "px";
      canvas.style.height = mh + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function render(now) {
      if (!dragging) {
        if (!reducedMotionQuery.matches) {
          yaw += 0.0055 + velYaw;
          pitch += velPitch;
        }
        velYaw *= 0.92;
        velPitch *= 0.9;
        pitch = Math.max(-0.65, Math.min(0.75, pitch));
      }
      pulse *= 0.9;

      const shapeName = SHAPE_ORDER[shapeIdx];
      const geom = shapes[shapeName];
      ctx.fillStyle = "#0E0F1B";
      ctx.fillRect(0, 0, mw, mh);

      // Subtle architectural grid lines
      ctx.strokeStyle = "rgba(255, 208, 40, 0.06)";
      ctx.lineWidth = 1;
      for (let gx = 48; gx < mw; gx += 72) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, mh); ctx.stroke();
      }

      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      const cosX = Math.cos(pitch), sinX = Math.sin(pitch);
      const scale = (mw < 640 ? 54 : mw < 880 ? 110 : 142) * (1 + pulse * 0.14);
      const ox = mw < 640 ? mw - 66 : mw * 0.5;
      const oy = mw < 640 ? mh * 0.48 : mh * 0.5;

      const proj = geom.verts.map(([vx, vy, vz]) => {
        const x1 = vx * cosY - vz * sinY;
        const z1 = vx * sinY + vz * cosY;
        const y2 = vy * cosX - z1 * sinX;
        const z2 = vy * sinX + z1 * cosX;
        const p = 3.8 / (3.8 + z2);
        return { x: ox + x1 * scale * p, y: oy + y2 * scale * p, z: z2 };
      });

      const sortedFaces = geom.faces
        .map((face) => ({
          face,
          z: face.reduce((s, idx) => s + proj[idx].z, 0) / face.length
        }))
        .sort((a, b) => b.z - a.z);

      for (let i = 0; i < sortedFaces.length; i++) {
        const { face, z } = sortedFaces[i];
        ctx.beginPath();
        face.forEach((idx, k) => {
          if (k === 0) ctx.moveTo(proj[idx].x, proj[idx].y);
          else ctx.lineTo(proj[idx].x, proj[idx].y);
        });
        ctx.closePath();
        const frontTint = shapeName === "spire" ? "rgba(0, 229, 255, 0.22)"
          : shapeName === "gem" ? "rgba(255, 35, 75, 0.24)"
          : "rgba(255, 208, 40, 0.22)";
        ctx.fillStyle = z < -0.05 ? frontTint : "rgba(6, 6, 12, 0.92)";
        ctx.fill();
      }

      const edgeColor = shapeName === "spire" ? "#00E5FF" : shapeName === "gem" ? "#FF234B" : "#FFD028";
      ctx.strokeStyle = edgeColor;
      ctx.lineWidth = 1.9 + pulse * 1.4;
      for (let i = 0; i < geom.edges.length; i++) {
        const a = proj[geom.edges[i][0]];
        const b = proj[geom.edges[i][1]];
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Glowing vertex jewels
      const pulseR = 2.6 + Math.sin(now * 0.006) * 0.8;
      for (let i = 0; i < proj.length; i++) {
        if (proj[i].y < oy - 20) {
          ctx.fillStyle = i % 2 === 0 ? "#00E5FF" : "#FAF8F2";
          ctx.fillRect(proj[i].x - pulseR * 0.5, proj[i].y - pulseR * 0.5, pulseR, pulseR);
        }
      }

      function silhouetteAtY(yBaseline) {
        const yTop = yBaseline - fontSize * 0.7;
        const yBot = yBaseline + fontSize * 0.28;
        let minX = Infinity, maxX = -Infinity;
        const ys = [yTop, (yTop + yBot) * 0.5, yBot];
        for (let s = 0; s < ys.length; s++) {
          const syLine = ys[s];
          for (let i = 0; i < geom.edges.length; i++) {
            const a = proj[geom.edges[i][0]];
            const b = proj[geom.edges[i][1]];
            if ((a.y <= syLine && b.y >= syLine) || (b.y <= syLine && a.y >= syLine)) {
              const span = b.y - a.y;
              const t = Math.abs(span) < 0.001 ? 0.5 : (syLine - a.y) / span;
              const ix = a.x + (b.x - a.x) * t;
              if (ix < minX) minX = ix;
              if (ix > maxX) maxX = ix;
            }
          }
        }
        for (let i = 0; i < proj.length; i++) {
          if (proj[i].y >= yTop && proj[i].y <= yBot) {
            if (proj[i].x < minX) minX = proj[i].x;
            if (proj[i].x > maxX) maxX = proj[i].x;
          }
        }
        if (minX === Infinity) return null;
        const pad = mw < 640 ? 18 : 40;
        return [minX - pad, maxX + pad];
      }

      const padX = mw < 640 ? 22 : 36;
      const padY = mw < 640 ? 32 : 32;
      const minSpan = mw < 640 ? 115 : 84;
      let lineCount = 0;

      if (window.Pretext && prepLeft && prepRight && prepCombined) {
        ctx.font = fontSpec;
        ctx.fillStyle = "#FAF8F2";
        ctx.textBaseline = "alphabetic";
        ctx.textAlign = "left";
        let y = padY + fontSize;

        if (mw < 640) {
          // Right-docked 3D sculpture -> single continuous wide left column (zero split gaps!)
          let cursor = { segmentIndex: 0, graphemeIndex: 0 };
          while (y < mh - padY) {
            const cut = silhouetteAtY(y);
            const maxRight = cut ? Math.min(mw - padX, cut[0] + 6) : mw - padX;
            const spanW = maxRight - padX;
            if (spanW >= minSpan) {
              const line = window.Pretext.layoutNextLine(prepCombined, spanW, cursor);
              if (!line || (line.end.segmentIndex === cursor.segmentIndex && line.end.graphemeIndex === cursor.graphemeIndex)) {
                break;
              }
              ctx.fillText(line.text, padX, y);
              cursor = line.end;
              lineCount++;
            }
            y += lineHeight;
          }
        } else if (mw < 680) {
          let cursor = { segmentIndex: 0, graphemeIndex: 0 };
          while (y < mh - padY) {
            const cut = silhouetteAtY(y);
            const maxRight = cut ? Math.min(mw - padX, cut[0]) : mw - padX;
            const spanW = maxRight - padX;
            if (spanW >= minSpan) {
              const line = window.Pretext.layoutNextLine(prepCombined, spanW, cursor);
              if (!line || (line.end.segmentIndex === cursor.segmentIndex && line.end.graphemeIndex === cursor.graphemeIndex)) {
                break;
              }
              ctx.fillText(line.text, padX, y);
              cursor = line.end;
              lineCount++;
            }
            y += lineHeight;
          }
        } else {
          const curL = { segmentIndex: 0, graphemeIndex: 0 };
          const curR = { segmentIndex: 0, graphemeIndex: 0 };
          let doneL = false, doneR = false;
          while (y < mh - padY) {
            const cut = silhouetteAtY(y);
            const leftEnd = cut ? Math.min(mw * 0.5 - 22, cut[0]) : mw * 0.5 - 30;
            const rightStart = cut ? Math.max(mw * 0.5 + 22, cut[1]) : mw * 0.5 + 30;

            if (!doneL && leftEnd - padX >= minSpan) {
              const l = window.Pretext.layoutNextLine(prepLeft, leftEnd - padX, curL);
              if (!l || (l.end.segmentIndex === curL.segmentIndex && l.end.graphemeIndex === curL.graphemeIndex)) {
                doneL = true;
              } else {
                ctx.fillText(l.text, padX, y);
                curL.segmentIndex = l.end.segmentIndex;
                curL.graphemeIndex = l.end.graphemeIndex;
                lineCount++;
              }
            }
            if (!doneR && (mw - padX) - rightStart >= minSpan) {
              const r = window.Pretext.layoutNextLine(prepRight, (mw - padX) - rightStart, curR);
              if (!r || (r.end.segmentIndex === curR.segmentIndex && r.end.graphemeIndex === curR.graphemeIndex)) {
                doneR = true;
              } else {
                ctx.fillText(r.text, rightStart, y);
                curR.segmentIndex = r.end.segmentIndex;
                curR.graphemeIndex = r.end.graphemeIndex;
                lineCount++;
              }
            }
            if (doneL && doneR) break;
            y += lineHeight;
          }
        }
      }
      pretextLinesLast = lineCount;
    }

    function loop(now) {
      rafId = 0;
      if (!visible || document.hidden) return;
      render(now);
      if (!reducedMotionQuery.matches || dragging || Math.abs(velYaw) > 0.0005 || pulse > 0.02) {
        rafId = requestAnimationFrame(loop);
      }
    }

    function start() {
      if (!rafId && visible && !document.hidden) rafId = requestAnimationFrame(loop);
    }

    canvas.addEventListener("pointerdown", (e) => {
      dragging = true;
      moved = 0;
      lastPx = e.clientX;
      lastPy = e.clientY;
      try { canvas.setPointerCapture?.(e.pointerId); } catch (_) {}
      start();
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastPx;
      const dy = e.clientY - lastPy;
      moved += Math.abs(dx) + Math.abs(dy);
      lastPx = e.clientX;
      lastPy = e.clientY;
      yaw += dx * 0.01;
      pitch = Math.max(-0.65, Math.min(0.75, pitch + dy * 0.006));
      velYaw = dx * 0.0014;
      velPitch = dy * 0.0008;
      render(performance.now());
    });
    const release = () => {
      if (!dragging) return;
      dragging = false;
      if (moved < 6) {
        // Click directly on sculpture morphs shape with golden/cyan pulse
        shapeIdx = (shapeIdx + 1) % SHAPE_ORDER.length;
        pulse = 1;
        velYaw += 0.04;
        sfx.playMorph();
        render(performance.now());
        start();
      }
    };
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);

    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible) start();
      }, { threshold: 0.02 }).observe(wrap);
    }

    window.addEventListener("resize", () => {
      prepareText();
      resize();
      render(performance.now());
    });

    resize();
    const fontReady = document.fonts && document.fonts.ready
      ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))])
      : Promise.resolve();
    fontReady.then(() => {
      prepareText();
      render(performance.now());
      start();
    });
  }

  /* -------------------------------------------------------------------------
     7. The Houses — Full-Bleed Fluid Plasma Wave Rivalry (Zero Toolbar Buttons)
     ------------------------------------------------------------------------- */
  function initFluidRivalry() {
    const stage = document.getElementById("rivalry-stage");
    const canvas = document.getElementById("fluid-split-canvas");
    if (!stage || !canvas) return;
    const ctx = canvas.getContext("2d");

    let rw = 1200, rh = 420, dpr = 1;
    let seamPos = 0.5, seamTarget = 0.5, waveJolt = 0;
    let visible = true, rafId = 0;
    const sparks = Array.from({ length: 36 }, (_, i) => ({
      side: i % 2 === 0 ? "elders" : "heirs",
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.0012,
      vy: -0.0008 - Math.random() * 0.0014,
      s: 2 + Math.random() * 3.5
    }));

    function resize() {
      rw = Math.max(280, stage.clientWidth);
      rh = Math.max(300, stage.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(rw * dpr);
      canvas.height = Math.floor(rh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      render(performance.now());
    }

    function render(now) {
      seamPos += (seamTarget - seamPos) * 0.12;
      waveJolt *= 0.91;

      // Left: Vibrant Elders Crimson + diagonal heraldic stripes
      ctx.fillStyle = "#B91234";
      ctx.fillRect(0, 0, rw, rh);
      ctx.save();
      ctx.fillStyle = "rgba(255, 208, 40, 0.12)";
      const stripeOffset = reducedMotionQuery.matches ? 0 : (now * 0.03) % 64;
      for (let sx = -rh; sx < rw * seamPos + 120; sx += 64) {
        ctx.beginPath();
        ctx.moveTo(sx + stripeOffset, 0);
        ctx.lineTo(sx + stripeOffset + 24, 0);
        ctx.lineTo(sx + stripeOffset - rh * 0.45 + 24, rh);
        ctx.lineTo(sx + stripeOffset - rh * 0.45, rh);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Right: Electric Heirs Cobalt clipping behind fluid plasma wave
      const baseX = rw * seamPos;
      const steps = 32;
      const waveAt = (i) => {
        if (reducedMotionQuery.matches) return 0;
        const amp = 20 + waveJolt * 26;
        return Math.sin(now * 0.0024 + i * 0.34) * amp + Math.cos(now * 0.0017 + i * 0.2) * 10;
      };

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(rw, 0);
      ctx.lineTo(baseX + waveAt(0), 0);
      for (let i = 1; i <= steps; i++) {
        ctx.lineTo(baseX + waveAt(i), (i / steps) * rh);
      }
      ctx.lineTo(rw, rh);
      ctx.closePath();
      ctx.fillStyle = "#1542C8";
      ctx.fill();
      ctx.clip();

      // Animated cyan speed rays inside Heirs
      ctx.fillStyle = "rgba(0, 229, 255, 0.16)";
      const rayOff = reducedMotionQuery.matches ? 0 : (now * 0.04) % 72;
      for (let sx = baseX - 100; sx < rw + rh; sx += 72) {
        ctx.beginPath();
        ctx.moveTo(sx - rayOff, 0);
        ctx.lineTo(sx - rayOff + 20, 0);
        ctx.lineTo(sx - rayOff + rh * 0.45 + 20, rh);
        ctx.lineTo(sx - rayOff + rh * 0.45, rh);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Drifting house sparks
      for (let i = 0; i < sparks.length; i++) {
        const sp = sparks[i];
        if (!reducedMotionQuery.matches) {
          sp.x += sp.vx;
          sp.y += sp.vy;
          if (sp.y < -0.05) { sp.y = 1.05; sp.x = Math.random(); }
        }
        const px = sp.side === "elders" ? sp.x * Math.max(40, baseX) : baseX + sp.x * Math.max(40, rw - baseX);
        ctx.fillStyle = sp.side === "elders" ? "#FFD028" : "#00E5FF";
        ctx.globalAlpha = 0.65;
        ctx.fillRect(px, sp.y * rh, sp.s, sp.s);
      }
      ctx.globalAlpha = 1;

      // Multi-layered electric gold + white-hot plasma wave divider
      const drawSeam = (stroke, width) => {
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const x = baseX + waveAt(i);
          const y = (i / steps) * rh;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.stroke();
      };
      drawSeam("rgba(255, 208, 40, 0.35)", 14);
      drawSeam("#FFD028", 5.5);
      drawSeam("#FAF8F2", 2);
    }

    function loop(now) {
      rafId = 0;
      if (!visible || document.hidden || reducedMotionQuery.matches) return;
      render(now);
      rafId = requestAnimationFrame(loop);
    }

    function start() {
      if (!rafId && visible && !document.hidden && !reducedMotionQuery.matches) {
        rafId = requestAnimationFrame(loop);
      }
    }

    stage.addEventListener("pointermove", (e) => {
      const rect = stage.getBoundingClientRect();
      seamTarget = Math.max(0.24, Math.min(0.76, (e.clientX - rect.left) / rect.width));
      if (reducedMotionQuery.matches) {
        seamPos = seamTarget;
        render(performance.now());
      }
    });
    stage.addEventListener("pointerleave", () => { seamTarget = 0.5; });
    stage.addEventListener("click", (e) => {
      const rect = stage.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      seamTarget = nx < 0.5 ? 0.68 : 0.32;
      waveJolt = 1;
      if (reducedMotionQuery.matches) {
        seamPos = seamTarget;
        render(performance.now());
      }
    });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible) start();
      }, { threshold: 0.02 }).observe(stage);
    }

    window.addEventListener("resize", resize);
    resize();
    start();
  }

  /* -------------------------------------------------------------------------
     8. Trophy Road — Scroll-Lit Track (10 / 25 / 45 / 100)
     ------------------------------------------------------------------------- */
  function initTrophyRoad() {
    const road = document.getElementById("trophy-road");
    const fill = document.getElementById("road-track-fill");
    const arenas = road ? Array.from(road.querySelectorAll(".road-arena")) : [];
    if (!road || !fill || !arenas.length) return;

    const markers = arenas.map((arena) => ({
      node: arena.querySelector(".road-node"),
      points: parseInt(arena.querySelector(".arena-pts").textContent, 10)
    }));

    viewportUpdates.push(() => {
      const track = fill.parentElement.getBoundingClientRect();
      if (!reducedMotionQuery.matches && (track.bottom < -120 || track.top > window.innerHeight + 120)) return;
      const cursor = reducedMotionQuery.matches ? track.bottom : window.innerHeight * 0.64;
      markers.forEach(({ node }, i) => {
        arenas[i].classList.toggle("is-lit", cursor >= node.getBoundingClientRect().top);
      });
      const progress = clamp01((cursor - track.top) / Math.max(1, track.height));
      fill.style.setProperty("--road-progress", progress.toFixed(4));
    });
  }

  /* -------------------------------------------------------------------------
     9. Trials — Immediately Visible Click-to-Punch Arcade Tickets
     ------------------------------------------------------------------------- */
  function initTrials() {
    const tickets = Array.from(document.querySelectorAll(".ticket-card"));
    tickets.forEach((btn) => {
      btn.addEventListener("click", () => {
        const punched = btn.getAttribute("aria-pressed") === "true";
        btn.setAttribute("aria-pressed", String(!punched));
        btn.classList.toggle("is-punched", !punched);
        sfx.playPunch(!punched);
      });
    });
  }

  function initWaxSeal() {
    const seal = document.getElementById("wax-seal-btn");
    if (!seal) return;
    seal.addEventListener("click", () => {
      seal.classList.remove("is-shaking");
      void seal.offsetWidth;
      seal.classList.add("is-shaking");
      sfx.playSeal();
    });
  }

  /* -------------------------------------------------------------------------
     10. Optional Announcements from config.js
     ------------------------------------------------------------------------- */
  function renderDecree() {
    const container = document.getElementById("decree-container");
    if (!container) return;
    const items = Array.isArray(config.announcements) ? config.announcements : [];
    const valid = items.filter((it) => it && typeof it.title === "string" && it.title.trim());
    if (!valid.length) return;

    const listEl = document.createElement("div");
    listEl.className = "decree-list";
    valid.forEach((item) => {
      const article = document.createElement("article");
      article.className = "decree-item";
      if (typeof item.date === "string" && item.date.trim()) {
        const d = document.createElement("p");
        d.className = "decree-item-date";
        d.textContent = item.date.trim();
        article.appendChild(d);
      }
      const h = document.createElement("h3");
      h.className = "decree-item-title";
      h.textContent = item.title.trim();
      article.appendChild(h);
      if (typeof item.body === "string" && item.body.trim()) {
        const b = document.createElement("p");
        b.className = "decree-item-body";
        b.textContent = item.body.trim();
        article.appendChild(b);
      }
      listEl.appendChild(article);
    });
    container.textContent = "";
    container.appendChild(listEl);
    container.hidden = false;
  }

  /* -------------------------------------------------------------------------
     11. Enlist Form (exact Apps Script doPost text/plain JSON contract)
     ------------------------------------------------------------------------- */
  let previewVictoryFn = () => {};

  function initJoinForm() {
    const form = document.getElementById("enlist-form");
    const banner = document.getElementById("recruit-banner");
    const confettiCanvas = document.getElementById("victory-confetti-canvas");
    const recruitSub = document.getElementById("recruit-sub");
    const victoryCard = document.getElementById("enlist-victory");
    const envelopeStage = document.getElementById("envelope-stage");
    const envelopeScene = document.getElementById("envelope-scene");
    const envelopeLetterHouse = document.getElementById("envelope-letter-house");
    const envelopeLetterName = document.getElementById("envelope-letter-name");
    const letterSealBtn = document.getElementById("letter-seal");
    const victoryPass = document.getElementById("victory-pass");
    const victoryHeading = document.getElementById("victory-heading");
    const victoryPlayerName = document.getElementById("victory-player-name");
    const victoryPlayerRole = document.getElementById("victory-player-role");
    const victoryMessage = document.getElementById("victory-message");
    const victorySaveBtn = document.getElementById("victory-save-btn");
    const victoryReplayBtn = document.getElementById("victory-replay-btn");
    const victoryResetBtn = document.getElementById("victory-reset-btn");
    const statusPill = document.getElementById("join-status-tag");
    const noticeBox = document.getElementById("join-unavailable-notice");
    const statusText = document.getElementById("join-status-text");
    const yearSelect = document.getElementById("reg-year");
    const armyPreview = document.getElementById("army-preview");
    const armyBadge = document.getElementById("army-preview-badge");
    const armyNote = document.getElementById("army-preview-note");
    const feedback = document.getElementById("enlist-feedback");
    const submitBtn = document.getElementById("enlist-submit");
    const submitLabel = document.getElementById("enlist-submit-label");
    if (!form || !submitBtn) return;

    let lastPass = { armyKey: "elders", playerName: "Contender", role: "Senior King — The Elders", confirmText: "Registration confirmed!" };
    let confettiRaf = 0;
    let revealTimers = [];

    function clearRevealTimers() {
      for (let i = 0; i < revealTimers.length; i++) {
        clearTimeout(revealTimers[i]);
      }
      revealTimers = [];
    }

    function launchVictoryConfetti(armyKey) {
      if (!confettiCanvas || !banner) return;
      if (confettiRaf) cancelAnimationFrame(confettiRaf);
      const ctx = confettiCanvas.getContext("2d");
      const w = Math.max(300, banner.clientWidth);
      const h = Math.max(300, banner.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      confettiCanvas.width = Math.floor(w * dpr);
      confettiCanvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const palette = armyKey === "heirs"
        ? ["#00E5FF", "#2D6BFF", "#FAF8F2", "#FFD028"]
        : ["#FF234B", "#FFD028", "#FAF8F2", "#FF6E89"];

      const shards = Array.from({ length: 120 }, () => {
        const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.9;
        const spd = 4.5 + Math.random() * 10.5;
        return {
          x: w * 0.62 + (Math.random() - 0.5) * 90,
          y: h * 0.42,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 2,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.28,
          rw: 6 + Math.random() * 9,
          rh: 4 + Math.random() * 7,
          col: palette[Math.floor(Math.random() * palette.length)],
          life: 1
        };
      });

      if (reducedMotionQuery.matches) {
        ctx.clearRect(0, 0, w, h);
        return;
      }

      const t0 = performance.now();
      function step(now) {
        const elapsed = (now - t0) / 1000;
        ctx.clearRect(0, 0, w, h);
        let alive = 0;
        for (let i = 0; i < shards.length; i++) {
          const s = shards[i];
          s.x += s.vx;
          s.y += s.vy;
          s.vy += 0.24;
          s.vx *= 0.99;
          s.rot += s.vr;
          s.life = Math.max(0, 1 - elapsed / 2.2);
          if (s.life > 0.02 && s.y < h + 40) {
            alive++;
            ctx.save();
            ctx.translate(s.x, s.y);
            ctx.rotate(s.rot);
            ctx.globalAlpha = s.life;
            ctx.fillStyle = s.col;
            ctx.fillRect(-s.rw * 0.5, -s.rh * 0.5, s.rw, s.rh);
            ctx.restore();
          }
        }
        if (alive > 0 && elapsed < 2.4) {
          confettiRaf = requestAnimationFrame(step);
        } else {
          ctx.clearRect(0, 0, w, h);
          confettiRaf = 0;
        }
      }
      confettiRaf = requestAnimationFrame(step);
    }

    function setVictoryStage(stage, freezePeel) {
      if (!victoryCard) return;
      if (letterSealBtn) letterSealBtn.classList.toggle("is-peel-freeze", Boolean(freezePeel));
      victoryCard.setAttribute("data-stage", stage);
    }

    function advanceToOpen() {
      clearRevealTimers();
      setVictoryStage("open", false);
      launchVictoryConfetti(lastPass.armyKey);
      sfx.playVictory();
      revealTimers.push(setTimeout(() => {
        setVictoryStage("revealed", false);
      }, 1300));
    }

    function advanceToPeel() {
      clearRevealTimers();
      setVictoryStage("peel", false);
      sfx.playSealPeel();
      revealTimers.push(setTimeout(() => {
        advanceToOpen();
      }, 1270));
    }

    function showVictoryPass(armyKey, playerName, roleLabel, confirmText, stageOverride) {
      clearRevealTimers();
      const isHeirs = armyKey === "heirs";
      const houseName = isHeirs ? "The Heirs" : "The Elders";
      lastPass = {
        armyKey: isHeirs ? "heirs" : "elders",
        playerName: String(playerName || "Contender").trim() || "Contender",
        role: String(roleLabel || houseName),
        confirmText: confirmText || "Registration confirmed!"
      };
      if (banner) banner.setAttribute("data-army", lastPass.armyKey);
      if (envelopeStage) envelopeStage.setAttribute("data-army", lastPass.armyKey);
      if (victoryPass) victoryPass.setAttribute("data-army", lastPass.armyKey);
      if (envelopeLetterHouse) envelopeLetterHouse.textContent = isHeirs ? "THE HEIRS" : "THE ELDERS";
      if (envelopeLetterName) envelopeLetterName.textContent = lastPass.playerName;
      if (victoryHeading) victoryHeading.textContent = "You have joined " + houseName;
      if (victoryPlayerName) victoryPlayerName.textContent = lastPass.playerName;
      if (victoryPlayerRole) victoryPlayerRole.textContent = lastPass.role;
      if (victoryMessage) victoryMessage.textContent = lastPass.confirmText;
      if (recruitSub) {
        recruitSub.textContent = isHeirs ? "The Heirs — Cobalt & Cyan" : "The Elders — Crimson & Gold";
      }
      if (victoryCard) {
        form.hidden = true;
        victoryCard.hidden = false;
      }

      if (stageOverride) {
        if (stageOverride === "peel-mid") {
          setVictoryStage("peel", true);
        } else {
          setVictoryStage(stageOverride, false);
          if (stageOverride === "open" || stageOverride === "revealed") {
            launchVictoryConfetti(lastPass.armyKey);
          }
        }
        return;
      }

      if (reducedMotionQuery.matches) {
        setVictoryStage("revealed", false);
        victoryCard?.focus();
        sfx.playVictory();
        return;
      }

      // Game-like 4-Act Royal Envelope -> Slow Wax Peel -> Opening Flap -> Unfolding Letter
      setVictoryStage("idle", false);
      if (victoryCard) void victoryCard.offsetWidth;
      setVictoryStage("arrive", false);
      victoryCard?.focus();
      sfx.playEnvelopeDrop();
      revealTimers.push(setTimeout(() => {
        advanceToPeel();
      }, 680));
    }

    function downloadPassPng() {
      const c = document.createElement("canvas");
      c.width = 1080;
      c.height = 1350;
      const ctx = c.getContext("2d");
      const isHeirs = lastPass.armyKey === "heirs";
      const accent = isHeirs ? "#00E5FF" : "#FFD028";
      const side = isHeirs ? "#2D6BFF" : "#FF234B";
      const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
      grad.addColorStop(0, isHeirs ? "#0F319A" : "#7B0B24");
      grad.addColorStop(0.58, "#0A0B14");
      grad.addColorStop(1, "#06060C");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1350);

      // Outer poster border
      ctx.strokeStyle = accent;
      ctx.lineWidth = 18;
      ctx.strokeRect(42, 42, 996, 1266);
      ctx.strokeStyle = side;
      ctx.lineWidth = 6;
      ctx.strokeRect(72, 72, 936, 1206);

      ctx.textAlign = "center";
      ctx.fillStyle = "#FAF8F2";
      ctx.font = '700 44px "Bungee", Impact, sans-serif';
      ctx.fillText("CODECROWN 2026", 540, 200);

      ctx.fillStyle = accent;
      ctx.font = '400 28px "Silkscreen", monospace';
      ctx.fillText("OFFICIAL CONTENDER PASS", 540, 258);

      // Crown crest
      ctx.save();
      ctx.translate(540, 495);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-130, 80); ctx.lineTo(-150, -60); ctx.lineTo(-55, 8);
      ctx.lineTo(0, -110); ctx.lineTo(55, 8); ctx.lineTo(150, -60); ctx.lineTo(130, 80);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-130, 100, 260, 28);
      ctx.restore();

      ctx.fillStyle = "#D2DAEA";
      ctx.font = '400 32px "Silkscreen", monospace';
      ctx.fillText(isHeirs ? "THE HEIRS" : "THE ELDERS", 540, 725);

      ctx.fillStyle = accent;
      ctx.font = '400 104px "Pirata One", Georgia, serif';
      const safeName = lastPass.playerName.slice(0, 26);
      ctx.fillText(safeName, 540, 865);

      ctx.fillStyle = "#FAF8F2";
      ctx.font = '700 34px "Silkscreen", monospace';
      ctx.fillText(lastPass.role.toUpperCase(), 540, 955);

      // Bottom ribbon
      ctx.fillStyle = side;
      ctx.fillRect(72, 1110, 936, 100);
      ctx.fillStyle = "#FAF8F2";
      ctx.font = '700 30px "Bungee", sans-serif';
      ctx.fillText("CLUB RUDRA — RV UNIVERSITY", 540, 1172);

      const url = c.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = "codecrown-2026-pass.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }

    previewVictoryFn = (armyKey, name, category, stageOverride) => {
      const isHeirs = armyKey === "heirs";
      const role = String(category || (isHeirs ? "Junior King" : "Senior King")) + " — " + (isHeirs ? "The Heirs" : "The Elders");
      showVictoryPass(isHeirs ? "heirs" : "elders", name || "Sample Champion", role, "Registration confirmed!", stageOverride);
    };

    if (letterSealBtn) {
      letterSealBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (victoryCard && victoryCard.getAttribute("data-stage") === "arrive") {
          advanceToPeel();
        }
      });
    }
    if (envelopeScene) {
      envelopeScene.addEventListener("click", () => {
        if (!victoryCard) return;
        const st = victoryCard.getAttribute("data-stage");
        if (st === "arrive") advanceToPeel();
        else if (st === "peel" && !letterSealBtn?.classList.contains("is-peel-freeze")) advanceToOpen();
      });
    }
    if (victoryReplayBtn) {
      victoryReplayBtn.addEventListener("click", () => {
        showVictoryPass(lastPass.armyKey, lastPass.playerName, lastPass.role, lastPass.confirmText);
      });
    }
    if (victorySaveBtn) victorySaveBtn.addEventListener("click", downloadPassPng);

    const apiUrl = typeof config.apiUrl === "string" ? config.apiUrl.trim() : "";
    const isOpen = config.registrationOpen === true;
    const controls = Array.from(form.querySelectorAll("input, select, button"));

    function setFeedback(kind, message) {
      if (!feedback) return;
      feedback.className = "enlist-feedback" + (kind === "success" ? " is-success" : "");
      feedback.textContent = message;
      feedback.hidden = false;
    }

    function clearFeedback() {
      if (!feedback) return;
      feedback.hidden = true;
      feedback.textContent = "";
    }

    function updateArmyPreview() {
      if (!yearSelect || !armyPreview || !armyBadge || !armyNote) return;
      const year = parseInt(yearSelect.value, 10);
      if (year === 1 || year === 2) {
        armyPreview.className = "army-preview army-preview--heirs";
        armyBadge.textContent = "The Heirs";
        armyNote.textContent = "1st & 2nd Years — Cobalt & Cyan";
        armyPreview.hidden = false;
        if (banner) banner.setAttribute("data-army", "heirs");
        if (recruitSub) recruitSub.textContent = "The Heirs — Cobalt & Cyan";
      } else if (year === 3 || year === 4) {
        armyPreview.className = "army-preview army-preview--elders";
        armyBadge.textContent = "The Elders";
        armyNote.textContent = "3rd & 4th Years — Crimson & Gold";
        armyPreview.hidden = false;
        if (banner) banner.setAttribute("data-army", "elders");
        if (recruitSub) recruitSub.textContent = "The Elders — Crimson & Gold";
      } else {
        armyPreview.hidden = true;
        if (banner) banner.setAttribute("data-army", "neutral");
        if (recruitSub) recruitSub.textContent = "Select your year to reveal your house colours";
      }
    }

    const fields = Array.from(form.querySelectorAll(".form-field")).map((group) => {
      const inputs = Array.from(group.querySelectorAll("input, select"));
      const name = inputs[0].name;
      const error = document.createElement("span");
      error.className = "field-error";
      error.id = "error-" + name;
      error.hidden = true;
      group.appendChild(error);

      function report(message) {
        error.textContent = message;
        error.hidden = !message;
        inputs.forEach((input) => {
          if (message) {
            input.setAttribute("aria-invalid", "true");
            input.setAttribute("aria-describedby", error.id);
          } else {
            input.removeAttribute("aria-invalid");
            input.removeAttribute("aria-describedby");
          }
        });
      }

      function validate() {
        const value = form.elements.namedItem(name).value.trim();
        const valid =
          name === "year" ? /^[1-4]$/.test(value)
          : name === "category" ? ["King", "Queen"].includes(value)
          : value.length >= inputs[0].minLength && value.length <= inputs[0].maxLength;
        report(valid ? "" : {
          name: "Enter your full name (2 to 80 characters).",
          usn: "Enter your USN (5 to 20 characters).",
          year: "Select your year.",
          category: "Choose King or Queen.",
          hackerrank_id: "Enter your HackerRank ID (1 to 50 characters)."
        }[name]);
        return valid;
      }

      group.addEventListener("input", () => {
        if (!error.hidden) validate();
        clearFeedback();
      });
      return { name, input: inputs[0], report, validate };
    });

    if (victoryResetBtn) {
      victoryResetBtn.addEventListener("click", () => {
        clearRevealTimers();
        if (victoryCard) {
          victoryCard.setAttribute("data-stage", "idle");
          victoryCard.hidden = true;
        }
        if (letterSealBtn) letterSealBtn.classList.remove("is-peel-freeze");
        form.hidden = false;
        form.reset();
        updateArmyPreview();
        clearFeedback();
        fields[0].input.focus();
      });
    }

    if (yearSelect) yearSelect.addEventListener("change", updateArmyPreview);

    if (!isOpen || !apiUrl) {
      if (statusPill) {
        statusPill.textContent = isOpen ? "Connection Pending" : "Registration Closed";
        statusPill.classList.remove("is-open");
      }
      if (noticeBox && statusText) {
        statusText.textContent = !isOpen && !apiUrl
          ? "Registration is currently closed and the enlistment service is not connected yet."
          : !isOpen
          ? "Registration is currently closed."
          : "The registration endpoint (apiUrl) is empty in config.js. Submissions are disabled until connected.";
        noticeBox.hidden = false;
      }
      controls.forEach((el) => { el.disabled = true; });
      return;
    }

    if (statusPill) {
      statusPill.textContent = "Registration Open";
      statusPill.classList.add("is-open");
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      clearFeedback();
      if (submitBtn.disabled) return;
      const invalid = fields.filter((f) => !f.validate());
      if (invalid.length) {
        invalid[0].input.focus();
        return;
      }
      const payload = Object.fromEntries(
        fields.map(({ name }) => [name, form.elements.namedItem(name).value.trim()])
      );
      payload.year = Number(payload.year);
      controls.forEach((c) => { c.disabled = true; });
      submitBtn.setAttribute("aria-busy", "true");
      if (submitLabel) submitLabel.textContent = "Sending Enlistment...";

      fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      })
        .then((res) => {
          if (!res.ok) throw new Error("Registration unavailable");
          return res.json().catch(() => { throw new Error("Invalid server response."); });
        })
        .then((data) => {
          if (data && data.ok === true) {
            const isElders = payload.year === 3 || payload.year === 4;
            const armyName = isElders ? "The Elders" : "The Heirs";
            const armyKey = isElders ? "elders" : "heirs";
            const divLabel = isElders ? "Senior" : "Junior";
            const roleLabel = divLabel + " " + payload.category + " — " + armyName;
            showVictoryPass(armyKey, payload.name, roleLabel, "Registration confirmed!");
            form.reset();
          } else {
            const msg = data && typeof data.message === "string" && data.message.trim()
              ? data.message.trim()
              : "Registration could not be completed. Please try again.";
            const dup = /^(This USN|This HackerRank ID) is already registered[.]$/i.test(msg) &&
              fields.find((f) => f.name === (/HackerRank/i.test(msg) ? "hackerrank_id" : "usn"));
            if (dup) dup.report(msg);
            else {
              const safeMsg = [payload.usn, payload.hackerrank_id].some((v) => msg.includes(v))
                ? "Registration could not be completed. Please check your details."
                : msg;
              setFeedback("error", safeMsg);
            }
          }
        })
        .catch(() => {
          setFeedback("error", "Could not reach the enlistment server. Please check your connection and try again.");
        })
        .finally(() => {
          controls.forEach((c) => { c.disabled = false; });
          const invalidEl = form.querySelector('[aria-invalid="true"]');
          if (invalidEl) invalidEl.focus();
          submitBtn.removeAttribute("aria-busy");
          if (submitLabel) submitLabel.textContent = "Seal My Enlistment";
        });
    });
  }

  /* -------------------------------------------------------------------------
     12. Standings — Battle Meter & Live Leaderboard (Code.gs doGet)
     ------------------------------------------------------------------------- */
  function createRankCrownSvg(rank) {
    const svgNS = "http://www.w3.org/2000/svg";
    const colors = { 1: "#FFD028", 2: "#E2E8F0", 3: "#E0874B" };
    const fill = colors[rank];
    if (!fill) return null;
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 18");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "12");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", "M3 14 L2 5 L8 9 L12 2 L16 9 L22 5 L21 14 Z");
    path.setAttribute("fill", fill);
    svg.appendChild(path);
    return svg;
  }

  function initHallOfHonour() {
    const liveWrap = document.getElementById("hall-live-content");
    const stateCard = document.getElementById("hall-state-card");
    const stateTag = document.getElementById("hall-state-tag");
    const stateTitle = document.getElementById("hall-state-title");
    const stateText = document.getElementById("hall-state-text");
    const updatedEl = document.getElementById("hall-updated");
    const refreshBtn = document.getElementById("hall-refresh-btn");
    const refreshLabel = document.getElementById("hall-refresh-label");
    const warningEl = document.getElementById("hall-warning");

    const eldersAvgEl = document.getElementById("elders-avg");
    const heirsAvgEl = document.getElementById("heirs-avg");
    const tugEldersEl = document.getElementById("tug-elders");
    const tugHeirsEl = document.getElementById("tug-heirs");
    const tugMarkerEl = document.getElementById("tug-marker");
    const tugTrackEl = document.getElementById("tug-track");
    const meterSubEl = document.getElementById("battle-meter-sub");
    const meterNoteEl = document.getElementById("battle-meter-note");

    const tabs = Array.from(document.querySelectorAll(".honour-tab"));
    const panel = document.getElementById("honour-panel");
    const caption = document.getElementById("honour-caption");
    const tableWrap = document.getElementById("honour-table-wrap");
    const tbody = document.getElementById("honour-tbody");
    const emptyTabEl = document.getElementById("honour-empty-tab");
    if (!liveWrap || !stateCard || !tbody) return;

    const apiUrl = typeof config.apiUrl === "string" ? config.apiUrl.trim() : "";
    let allRows = [];
    let activeDivision = "Senior";
    let activeCategory = "King";
    let hasLoadedVisible = false;
    let isFetching = false;
    let previousGroup = "";

    function showState(tag, title, text) {
      scoreFrame = null;
      previousGroup = "";
      tbody.textContent = "";
      liveWrap.hidden = true;
      stateCard.hidden = false;
      if (stateTag) stateTag.textContent = tag;
      if (stateTitle) stateTitle.textContent = title;
      if (stateText) stateText.textContent = text;
    }

    function setBalance(percent) {
      const share = percent / 100;
      if (tugEldersEl) tugEldersEl.style.transform = "scaleX(" + share.toFixed(4) + ")";
      if (tugHeirsEl) tugHeirsEl.style.transform = "scaleX(" + (1 - share).toFixed(4) + ")";
      if (tugMarkerEl) tugMarkerEl.style.left = percent.toFixed(2) + "%";
    }

    function updateBattleMeter(rows) {
      const elders = rows.filter((r) => r && r.division === "Senior").sort((a, b) => toNum(b.total) - toNum(a.total));
      const heirs = rows.filter((r) => r && r.division === "Junior").sort((a, b) => toNum(b.total) - toNum(a.total));
      const n = Math.min(10, elders.length, heirs.length);

      if (n === 0) {
        if (eldersAvgEl) eldersAvgEl.textContent = elders.length ? "0.0 avg" : "-";
        if (heirsAvgEl) heirsAvgEl.textContent = heirs.length ? "0.0 avg" : "-";
        setBalance(50);
        if (meterSubEl) meterSubEl.textContent = "Average total of the top N players from each house (max 10)";
        if (meterNoteEl) meterNoteEl.textContent = "Awaiting players from both houses to begin the tug of war.";
        return;
      }

      let eldersSum = 0, heirsSum = 0;
      for (let i = 0; i < n; i++) {
        eldersSum += toNum(elders[i].total);
        heirsSum += toNum(heirs[i].total);
      }
      const eldersAvg = eldersSum / n;
      const heirsAvg = heirsSum / n;
      const combined = eldersAvg + heirsAvg;
      const pct = combined === 0 ? 50 : (eldersAvg / combined) * 100;

      if (eldersAvgEl) eldersAvgEl.textContent = eldersAvg.toFixed(1) + " avg";
      if (heirsAvgEl) heirsAvgEl.textContent = heirsAvg.toFixed(1) + " avg";
      setBalance(pct);
      if (meterSubEl) meterSubEl.textContent = "Comparing the average total of the top " + n + " player" + (n === 1 ? "" : "s") + " per house";

      let note = "Dead heat between The Elders and The Heirs.";
      if (eldersAvg > heirsAvg) note = "The Elders lead by " + (eldersAvg - heirsAvg).toFixed(1) + " average points.";
      else if (heirsAvg > eldersAvg) note = "The Heirs lead by " + (heirsAvg - eldersAvg).toFixed(1) + " average points.";
      if (meterNoteEl) meterNoteEl.textContent = note;
      if (tugTrackEl) {
        tugTrackEl.setAttribute(
          "aria-label",
          "The Elders average " + eldersAvg.toFixed(1) + " versus The Heirs average " + heirsAvg.toFixed(1) + " (top " + n + " each)"
        );
      }
    }

    function renderTable() {
      const filtered = allRows
        .filter((r) => r && r.division === activeDivision && r.category === activeCategory)
        .sort((a, b) => toNum(b.total) - toNum(a.total) || toNum(a.time) - toNum(b.time));

      if (caption) caption.textContent = activeDivision + " " + activeCategory + " leaderboard";
      if (panel) panel.setAttribute("data-faction", activeDivision === "Junior" ? "heirs" : "elders");

      const group = activeDivision + activeCategory;
      const previous = new Map();
      const names = new Map();
      if (previousGroup === group) {
        for (const row of tbody.rows) {
          const name = row.cells[1].textContent;
          previous.set(name, previous.has(name) ? null : {
            top: row.getBoundingClientRect().top,
            scores: Array.from(row.cells).slice(2).map((c) => toNum(c.textContent))
          });
        }
      }
      previousGroup = group;
      scoreFrame = null;
      tbody.textContent = "";

      if (!filtered.length) {
        if (tableWrap) tableWrap.hidden = true;
        if (emptyTabEl) emptyTabEl.hidden = false;
        return;
      }
      if (tableWrap) tableWrap.hidden = false;
      if (emptyTabEl) emptyTabEl.hidden = true;

      const frag = document.createDocumentFragment();
      const updates = [];
      filtered.forEach((player, idx) => {
        const rank = idx + 1;
        const tr = document.createElement("tr");

        const tdRank = document.createElement("td");
        tdRank.className = "col-rank";
        const rankWrap = document.createElement("span");
        rankWrap.className = "rank-cell";
        const num = document.createElement("span");
        num.textContent = "#" + String(rank);
        rankWrap.appendChild(num);
        if (rank <= 3) {
          const cw = document.createElement("span");
          cw.className = "rank-crowns";
          const crown = createRankCrownSvg(rank);
          if (crown) cw.appendChild(crown);
          rankWrap.appendChild(cw);
        }
        tdRank.appendChild(rankWrap);
        tr.appendChild(tdRank);

        const tdName = document.createElement("td");
        tdName.className = "col-name";
        tdName.textContent = typeof player.name === "string" && player.name.trim() ? player.name.trim() : "Unnamed";
        tr.appendChild(tdName);

        ["r1", "r2", "r3", "r4"].forEach((k) => {
          const td = document.createElement("td");
          td.className = "col-r";
          td.textContent = String(toNum(player[k]));
          tr.appendChild(td);
        });

        const tdTotal = document.createElement("td");
        tdTotal.className = "col-total";
        tdTotal.textContent = String(toNum(player.total));
        tr.appendChild(tdTotal);

        names.set(tdName.textContent, (names.get(tdName.textContent) || 0) + 1);
        updates.push({ tr, name: tdName.textContent });
        frag.appendChild(tr);
      });
      tbody.appendChild(frag);

      if (reducedMotionQuery.matches) return;
      const counts = [];
      const moves = [];
      updates.forEach(({ tr, name }) => {
        const old = names.get(name) === 1 && previous.get(name);
        if (old) {
          const delta = old.top - tr.getBoundingClientRect().top;
          if (delta) moves.push({ tr, delta });
        }
        for (let i = 2; i < tr.cells.length; i++) {
          const cell = tr.cells[i];
          const to = toNum(cell.textContent);
          const from = old ? old.scores[i - 2] : 0;
          if (from !== to) counts.push({ cell, from, to, integer: Number.isInteger(to) && Number.isInteger(from) });
        }
      });
      if (!moves.length && !counts.length) return;
      let start;
      scoreFrame = (now) => {
        if (start === undefined) start = now;
        const t = reducedMotionQuery.matches ? 1 : Math.min(1, (now - start) / 520);
        const rem = Math.pow(1 - t, 3);
        moves.forEach(({ tr, delta }) => {
          tr.style.translate = t === 1 ? "" : "0 " + (delta * rem).toFixed(2) + "px";
        });
        counts.forEach(({ cell, from, to, integer }) => {
          const cur = to + (from - to) * rem;
          cell.textContent = String(t === 1 ? to : integer ? Math.round(cur) : cur.toFixed(1));
        });
        if (t === 1) scoreFrame = null;
        return t < 1;
      };
      scheduleViewport();
    }

    function selectTab(tab) {
      activeDivision = tab.getAttribute("data-division") || "Senior";
      activeCategory = tab.getAttribute("data-category") || "King";
      tabs.forEach((t) => {
        const selected = t === tab;
        t.classList.toggle("is-active", selected);
        t.setAttribute("aria-selected", String(selected));
        t.setAttribute("tabindex", selected ? "0" : "-1");
      });
      if (panel && tab.id) panel.setAttribute("aria-labelledby", tab.id);
      if (hasLoadedVisible) renderTable();
    }

    tabs.forEach((tab, idx) => {
      tab.addEventListener("click", () => selectTab(tab));
      tab.addEventListener("keydown", (e) => {
        let next = null;
        if (e.key === "ArrowRight") next = (idx + 1) % tabs.length;
        else if (e.key === "ArrowLeft") next = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = tabs.length - 1;
        if (next !== null) {
          e.preventDefault();
          tabs[next].focus();
          selectTab(tabs[next]);
        }
      });
    });

    function fetchLeaderboard() {
      if (isFetching) return;
      if (!apiUrl) {
        showState("Sealed", "The scrolls are sealed", "Standings will appear here once the leaderboard URL is configured in config.js.");
        if (updatedEl) updatedEl.textContent = "Not yet connected";
        if (refreshBtn) refreshBtn.disabled = true;
        return;
      }
      isFetching = true;
      if (refreshBtn) refreshBtn.disabled = true;
      if (refreshLabel) refreshLabel.textContent = "Refreshing...";
      if (!hasLoadedVisible) {
        showState("Loading", "Unrolling the chronicle...", "Fetching the latest standings from the ledger.");
      }

      const sep = apiUrl.indexOf("?") === -1 ? "?" : "&";
      fetch(apiUrl + sep + "_=" + Date.now(), { method: "GET" })
        .then((res) => {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.json();
        })
        .then((data) => {
          if (!data || typeof data !== "object") throw new Error("Invalid response");
          if (updatedEl) {
            const stamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
            updatedEl.textContent = "Updated " + stamp;
          }
          if (data.visible !== true) {
            hasLoadedVisible = false;
            allRows = [];
            showState("Sealed", "The scrolls are sealed", "Scores remain hidden until the organisers unseal the leaderboard.");
            return;
          }
          hasLoadedVisible = true;
          allRows = Array.isArray(data.rows) ? data.rows : [];
          if (warningEl) warningEl.hidden = true;
          stateCard.hidden = true;
          liveWrap.hidden = false;
          updateBattleMeter(allRows);
          renderTable();
        })
        .catch(() => {
          if (!hasLoadedVisible) {
            showState("Unavailable", "Could not reach the chronicle", "Unable to load standings right now. Press Refresh to try again.");
            if (updatedEl) updatedEl.textContent = "Last attempt failed";
          } else if (warningEl) {
            warningEl.textContent = "Could not refresh standings just now. Showing last loaded results.";
            warningEl.hidden = false;
          }
        })
        .finally(() => {
          isFetching = false;
          if (refreshBtn) refreshBtn.disabled = false;
          if (refreshLabel) refreshLabel.textContent = "Refresh";
        });
    }

    if (refreshBtn) refreshBtn.addEventListener("click", fetchLeaderboard);
    fetchLeaderboard();
    if (apiUrl) window.setInterval(fetchLeaderboard, 60000);
  }

  /* -------------------------------------------------------------------------
     13. Four Thrones — Template Hydration from config.js
     ------------------------------------------------------------------------- */
  function renderThrones() {
    const grid = document.getElementById("thrones-grid");
    const emptyTpl = document.getElementById("throne-empty-template");
    const crownedTpl = document.getElementById("throne-crowned-template");
    if (!grid || !emptyTpl || !crownedTpl) return;

    const defaults = [
      { id: "senior-king", title: "Senior King", division: "The Elders — 3rd & 4th Years", faction: "elders", name: "", photo: "" },
      { id: "senior-queen", title: "Senior Queen", division: "The Elders — 3rd & 4th Years", faction: "elders", name: "", photo: "" },
      { id: "junior-king", title: "Junior King", division: "The Heirs — 1st & 2nd Years", faction: "heirs", name: "", photo: "" },
      { id: "junior-queen", title: "Junior Queen", division: "The Heirs — 1st & 2nd Years", faction: "heirs", name: "", photo: "" }
    ];
    const list = Array.isArray(config.winners) && config.winners.length === 4 ? config.winners : defaults;
    const frag = document.createDocumentFragment();

    list.forEach((entry) => {
      const winnerName = typeof entry.name === "string" ? entry.name.trim() : "";
      const winnerPhoto = typeof entry.photo === "string" ? entry.photo.trim() : "";
      const hasWinner = Boolean(winnerName && isSafeImagePath(winnerPhoto));
      const faction = entry.faction === "heirs" ? "heirs" : "elders";

      const clone = (hasWinner ? crownedTpl : emptyTpl).content.cloneNode(true);
      const card = clone.querySelector(".throne-card");
      if (card) card.setAttribute("data-faction", faction);

      const titleEl = clone.querySelector(".throne-title");
      const divisionEl = clone.querySelector(".throne-division");
      if (titleEl) titleEl.textContent = entry.title || "Royal Throne";
      if (divisionEl) divisionEl.textContent = String(entry.division || "").replace(/\s*·\s*/g, " — ");

      if (hasWinner) {
        const nameEl = clone.querySelector(".throne-winner-name");
        if (nameEl) nameEl.textContent = winnerName;
        const photoEl = clone.querySelector(".winner-photo");
        const fallbackEl = clone.querySelector(".winner-fallback");
        const monogramEl = clone.querySelector(".winner-monogram");
        if (monogramEl) monogramEl.textContent = getInitials(winnerName);
        if (photoEl) {
          photoEl.setAttribute("src", winnerPhoto);
          photoEl.setAttribute("alt", winnerName + " — " + (entry.title || "Champion"));
          photoEl.addEventListener("error", () => {
            photoEl.hidden = true;
            if (fallbackEl) fallbackEl.hidden = false;
          });
        }
      }
      frag.appendChild(clone);
    });

    grid.textContent = "";
    grid.appendChild(frag);
  }

  /* Read-only verification hook */
  window.__CODECROWN_V2 = {
    hasPretext: () => Boolean(window.Pretext && pretextReady),
    getPretextLines: () => pretextLinesLast,
    setRulerZoom: (flag) => { forcedRulerZoom = Boolean(flag); },
    getCrownStats: () => crownStatsFn(),
    previewVictory: (armyKey, name, category, stageOverride) => previewVictoryFn(armyKey, name, category, stageOverride)
  };

  /* Initialize */
  sfx.initToggle();
  hydrateConfigContent();
  initCountdown();
  initNavigation();
  renderThrones();
  initScrollBlurReveals();
  initScrollRuler();
  initHeroCrown();
  initPretextMonument();
  initFluidRivalry();
  initTrophyRoad();
  initTrials();
  initWaxSeal();
  renderDecree();
  initJoinForm();
  initHallOfHonour();
  scheduleViewport();
})();
