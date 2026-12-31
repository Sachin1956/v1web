/**
 * CodeCrown: Battle for the Crown — Client Script
 * Strict safety rule: all config or user-supplied text is rendered with
 * textContent, never innerHTML.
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
    if (text !== undefined) {
      el.textContent = text;
    }
  }

  function isSafeImagePath(src) {
    if (typeof src !== "string") return false;
    const trimmed = src.trim();
    if (!trimmed) return false;
    // Allow relative paths (e.g. assets/winners/name.jpg) or http(s) URLs.
    if (/^(javascript|vbscript|data):/i.test(trimmed)) return false;
    return true;
  }

  function getInitials(name) {
    const parts = String(name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!parts.length) return "★";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  /* -------------------------------------------------------------------------
     1. Populate Event Copy & Metadata from config.js
     ------------------------------------------------------------------------- */
  function parseEventDate(value) {
    const parts = /^(\d{4}-\d{2}-\d{2})(?:T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(\.\d+)?)?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?)?$/.exec(value);
    if (!parts) return null;
    const [, day, hour = "00", minute = "00", second = "00", fraction = "", zone = "+05:30"] = parts;
    const calendar = new Date(day);
    if (!Number.isFinite(+calendar) || calendar.toISOString().slice(0, 10) !== day) return null;
    return new Date(day + "T" + hour + ":" + minute + ":" + second + fraction + zone);
  }

  const eventStart = parseEventDate(config.date);

  function hydrateConfigContent() {
    setText("hero-title", config.eventName, "CodeCrown");
    document.querySelector(".title-glint span").textContent = document.getElementById("hero-title").textContent;
    const subtitle = [config.eventSubtitle || "Battle for the Crown", config.eventYear].filter(Boolean).join(" ");
    const title = (config.eventName || "CodeCrown") + ": " + subtitle;
    setText("hero-subtitle", subtitle);
    setText("footer-title", title);

    const organiser = config.organiser || "Club RUDRA";
    const institution = config.institution || "RV University";
    setText("hero-eyebrow", organiser + " · " + institution, "Club RUDRA · RV University");

    document.title = title + " | " + organiser + " · " + institution;
    document.querySelector('meta[name="description"]').content =
      title + " - an individual coding competition by " + organiser + ", " + institution;

    const eventDate = eventStart ? eventStart.toLocaleString("en-IN", {
      day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata",
      ...(config.date.includes("T") && { hour: "numeric", minute: "2-digit", timeZoneName: "short" })
    }) : config.date;
    const deadline = config.registrationDeadline || "To be announced";
    setText("hero-date", eventDate, "To be announced");
    setText("join-date", eventDate, "To be announced");
    setText("join-deadline", deadline, "To be announced");
  }

  /* -------------------------------------------------------------------------
     2. Shared motion and viewport updates
     ------------------------------------------------------------------------- */
  const viewportUpdates = [];
  let scoreFrame;
  let scheduleFrame;

  // Positions in the original paintings, before cover cropping or camera motion.
  const paintings = {
    wide: {
      width: 1344, height: 756,
      torches: [[121,548,26],[244,568,30],[200,525,18],[313,542,19],[520,511,24],
        [590,526,27],[672,491,18],[734,501,19],[774,476,14],[830,466,14],[898,467,16]],
      windows: [[950,308,42],[951,257,25],[951,224,12],[882,338,23],[1034,295,14],
        [867,245,8],[993,146,10],[1089,247,13],[874,219,16],[881,459,33]]
    },
    tall: {
      width: 756, height: 1344,
      torches: [[96,1076,30],[36,1017,18],[136,1040,19],[230,958,24],[300,978,27],
        [324,915,18],[383,930,19],[373,891,14],[435,895,16]],
      windows: [[456,698,42],[456,640,25],[456,604,12],[394,729,23],[531,684,14],
        [378,650,8],[493,522,10],[577,629,13],[383,594,16],[417,884,33]]
    }
  };

  function drawLights(ctx, painting, time) {
    ctx.globalCompositeOperation = "lighter";
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    glow.addColorStop(0, "rgba(255,202,106,0.88)");
    glow.addColorStop(0.25, "rgba(255,118,22,0.48)");
    glow.addColorStop(1, "rgba(255,102,10,0)");
    ctx.fillStyle = glow;
    function light(x, y, w, h, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(w, h);
      ctx.globalAlpha = alpha;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    for (const [x, y, size] of painting.torches) {
      const flicker = 0.68 + 0.16 * Math.sin(time * 9 + x) + 0.14 * Math.sin(time * 17 + y);
      light(x, y, size, size, flicker);
      light(x, y - 3 * flicker, size * 0.22, size * 0.58 * flicker, flicker);
    }
    for (const [x, y, size] of painting.windows) {
      light(x, y, size, size * 1.25, 0.29 + 0.14 * Math.sin(time * 1.5 + x));
    }
  }

  function drawFlock(ctx, painting, time) {
    const flight = ((time + 1) % 29) / 10;
    if (flight >= 1) return;
    const tall = painting === paintings.tall;
    ctx.fillStyle = "#101727";
    ctx.globalAlpha = 0.83 * Math.min(1, flight * 5, (1 - flight) * 5);
    for (let i = 0; i < 5; i++) {
      const wing = Math.sin(time * 5 + i * 2.3) * 4 - 2;
      ctx.save();
      ctx.translate((tall ? 365 : 775) - flight * 320 + i * 18,
        (tall ? 510 : 182) + flight * 84 + Math.sin(i * 2) * 13 + Math.sin(time + i) * 4);
      const scale = 1 - i * 0.09;
      ctx.scale(scale, scale);
      ctx.beginPath();
      ctx.moveTo(-10, wing);
      ctx.quadraticCurveTo(-4, wing * 0.65 - 2, 0, 0);
      ctx.quadraticCurveTo(4, wing * 0.65 - 2, 10, wing);
      ctx.quadraticCurveTo(4, wing * 0.6, 0, 2);
      ctx.quadraticCurveTo(-4, wing * 0.6, -10, wing);
      ctx.fill();
      ctx.restore();
    }
  }

  function initMotion() {
    const hero = document.getElementById("home");
    const media = document.getElementById("hero-media");
    const canvas = document.getElementById("embers-layer");
    const ctx = canvas.getContext("2d");
    const picture = media.querySelector("img");
    const timer = document.getElementById("hero-countdown");
    const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
    let painting, cover, centerY, cropY, timerId;
    let elapsed = 0, panX = 0, panY = 0, targetX = 0, targetY = 0;
    let particles = [];
    let width, height;
    let heroVisible = false;
    let frame = 0;
    let last = 0;
    let dirty = true;

    function updateCountdown() {
      clearTimeout(timerId);
      if (!eventStart || document.hidden || !heroVisible) return;
      const remaining = eventStart - Date.now();
      timer.hidden = remaining <= 0;
      if (timer.hidden) return;
      const seconds = Math.ceil(remaining / 1000);
      const pad = n => String(n).padStart(2, "0");
      timer.textContent = "Starts in " + Math.floor(seconds / 86400) + "d  " +
        pad(Math.floor(seconds / 3600) % 24) + "h  " + pad(Math.floor(seconds / 60) % 60) +
        "m  " + pad(seconds % 60) + "s";
      timerId = setTimeout(updateCountdown, remaining % 1000 || 1000);
    }

    function syncScene() {
      hero.classList.toggle("is-playing", heroVisible && !document.hidden && !reducedMotionQuery.matches);
      last = 0;
      updateCountdown();
      invalidate();
    }

    hero.addEventListener("pointermove", event => {
      if (!finePointer.matches || reducedMotionQuery.matches) return;
      targetX = (0.5 - event.clientX / width) * Math.min(16, width * 0.02);
      targetY = (0.5 - event.clientY / innerHeight) * 10;
    });
    hero.addEventListener("pointerleave", () => { targetX = targetY = 0; });

    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      painting = picture.currentSrc.includes("kingdom-tall") ? paintings.tall : paintings.wide;
      // Mirror object-fit: cover around the image's object-position anchor.
      const mediaHeight = media.clientHeight;
      const anchor = parseFloat(getComputedStyle(picture).objectPosition.split(" ")[1]) / 100;
      cover = Math.max(width / painting.width, mediaHeight / painting.height);
      centerY = media.offsetTop + mediaHeight / 2;
      cropY = (mediaHeight - painting.height * cover) * anchor - mediaHeight / 2;
      const ratio = Math.min(devicePixelRatio, 1.5);
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      if (ctx) ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      particles = Array.from({ length: width < 600 ? 14 : 38 }, () => ({
        x: Math.random() * width, age: Math.random(),
        speed: 0.035 + Math.random() * 0.05, size: 0.7 + Math.random() * 1.3
      }));
      invalidate();
    }

    function draw(dt) {
      elapsed += dt;
      const ease = 1 - Math.exp(-dt * 4);
      panX += (targetX - panX) * ease;
      panY += (targetY - panY) * ease;
      const zoom = 1.025 + 0.045 * (1 - Math.exp(-elapsed / 15));
      const x = panX, y = panY + Math.min(Math.max(scrollY * 0.16, 0), 90);
      media.style.transform = "translate3d(" + x + "px," + y + "px,0) scale(" + zoom + ")";
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.translate(width / 2 + x, centerY + y);
      ctx.scale(zoom, zoom);
      ctx.translate(-painting.width * cover / 2, cropY);
      ctx.scale(cover, cover);
      drawLights(ctx, painting, elapsed);
      drawFlock(ctx, painting, elapsed);
      ctx.restore();
      for (const p of particles) {
        p.age = (p.age + dt * p.speed) % 1;
        const x = p.x + 24 * Math.sin(p.age * 8 + p.x);
        const y = height * (1 - p.age);
        const glow = Math.sin(Math.PI * p.age);
        ctx.globalAlpha = glow * 0.15;
        ctx.fillStyle = "#ff952a";
        ctx.beginPath();
        ctx.arc(x, y, p.size * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = glow * 0.9;
        ctx.fillStyle = "#ffda83";
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function schedule() {
      if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
    }

    scheduleFrame = schedule;

    function invalidate() {
      dirty = true;
      schedule();
    }

    function tick(now) {
      frame = 0;
      if (dirty) {
        dirty = false;
        viewportUpdates.forEach(update => update());
      }
      if (scoreFrame?.(now)) schedule();
      if (ctx && heroVisible && !reducedMotionQuery.matches) {
        draw(last ? Math.min(now - last, 50) / 1000 : 0);
        last = now;
        schedule();
      }
    }

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.target === hero) {
            heroVisible = entry.isIntersecting;
            syncScene();
          } else {
            const scene = entry.target;
            scene.classList.toggle("in-view", entry.isIntersecting);
            if (scene.id === "honour-table-wrap") schedule();
            if (entry.isIntersecting && !reducedMotionQuery.matches) scene.classList.add("is-visible");
            if (entry.isIntersecting && scene.classList.contains("section-header")) observer.unobserve(scene);
          }
        }
      });
      observer.observe(hero);
      document.querySelectorAll(".section-header, .armies-arena, .road-arena, .chest-item, .oracle-orb-panel, .throne-crowned, #honour-table-wrap").forEach(el => observer.observe(el));
    } else {
      heroVisible = true;
      syncScene();
    }
    document.addEventListener("visibilitychange", () => {
      cancelAnimationFrame(frame);
      frame = 0;
      syncScene();
    });
    picture.addEventListener("load", resize);
    reducedMotionQuery.addEventListener?.("change", syncScene);
    window.addEventListener("scroll", invalidate, { passive: true });
    window.addEventListener("resize", resize);
    if ("ResizeObserver" in window) {
      new ResizeObserver(invalidate).observe(document.body);
      new ResizeObserver(resize).observe(media);
    }
    resize();
  }

  function initArmies() {
    const arena = document.getElementById("armies-arena");
    if (!arena) return;

    const panels = Array.from(arena.querySelectorAll(".army-panel"));
    let selectedArmy = "";

    function applyFocus(army) {
      if (army) {
        arena.setAttribute("data-focus", army);
      } else {
        arena.removeAttribute("data-focus");
      }
    }

    function updatePressed() {
      panels.forEach(function (panel) {
        const isSelected = panel.getAttribute("data-army") === selectedArmy;
        panel.setAttribute("aria-pressed", isSelected ? "true" : "false");
      });
    }

    panels.forEach(function (panel) {
      const army = panel.getAttribute("data-army");

      panel.addEventListener("pointerenter", function (event) {
        if (event.pointerType === "mouse") {
          applyFocus(army);
        }
      });

      panel.addEventListener("focus", function () {
        applyFocus(army);
      });

      panel.addEventListener("blur", function () {
        applyFocus(selectedArmy);
      });

      panel.addEventListener("click", function () {
        selectedArmy = selectedArmy === army ? "" : army;
        updatePressed();
        applyFocus(selectedArmy);
      });
    });

    arena.addEventListener("pointerleave", function (event) {
      if (event.pointerType === "mouse") {
        applyFocus(selectedArmy);
      }
    });
  }

  /* -------------------------------------------------------------------------
     5. Four Thrones (Empty Silhouettes OR Crowned Winners from config.js)
     ------------------------------------------------------------------------- */
  function renderThrones() {
    const grid = document.getElementById("thrones-grid");
    const emptyTpl = document.getElementById("throne-empty-template");
    const crownedTpl = document.getElementById("throne-crowned-template");
    if (!grid || !emptyTpl || !crownedTpl) return;

    const defaultWinners = [
      { id: "senior-king", title: "Senior King", division: "The Elders · 3rd & 4th Years", faction: "elders", name: "", photo: "" },
      { id: "senior-queen", title: "Senior Queen", division: "The Elders · 3rd & 4th Years", faction: "elders", name: "", photo: "" },
      { id: "junior-king", title: "Junior King", division: "The Heirs · 1st & 2nd Years", faction: "heirs", name: "", photo: "" },
      { id: "junior-queen", title: "Junior Queen", division: "The Heirs · 1st & 2nd Years", faction: "heirs", name: "", photo: "" }
    ];

    const list = Array.isArray(config.winners) && config.winners.length === 4
      ? config.winners
      : defaultWinners;

    const fragment = document.createDocumentFragment();

    list.forEach(function (entry, index) {
      const winnerName = typeof entry.name === "string" ? entry.name.trim() : "";
      const winnerPhoto = typeof entry.photo === "string" ? entry.photo.trim() : "";
      const hasWinner = Boolean(winnerName && isSafeImagePath(winnerPhoto));
      const faction = entry.faction === "heirs" ? "heirs" : "elders";

      const clone = (hasWinner ? crownedTpl : emptyTpl).content.cloneNode(true);
      const card = clone.querySelector(".throne-card");
      if (card) {
        card.setAttribute("data-faction", faction);
      }

      const titleEl = clone.querySelector(".throne-title");
      const divisionEl = clone.querySelector(".throne-division");
      if (titleEl) titleEl.textContent = entry.title || "Royal Throne";
      if (divisionEl) divisionEl.textContent = entry.division || "";

      if (hasWinner) {
        // Ensure unique SVG gradient ID per crowned card.
        const grad = clone.querySelector("#winnerCrownGold");
        const crownPath = clone.querySelector(".coronation-crown path");
        const crownRect = clone.querySelector(".coronation-crown rect");
        if (grad) {
          const uniqueId = "winnerCrownGold-" + index;
          grad.setAttribute("id", uniqueId);
          if (crownPath) crownPath.setAttribute("fill", "url(#" + uniqueId + ")");
          if (crownRect) crownRect.setAttribute("fill", "url(#" + uniqueId + ")");
        }

        const nameEl = clone.querySelector(".throne-winner-name");
        if (nameEl) nameEl.textContent = winnerName;

        const photoEl = clone.querySelector(".winner-photo");
        const fallbackEl = clone.querySelector(".winner-fallback");
        const monogramEl = clone.querySelector(".winner-monogram");
        if (monogramEl) monogramEl.textContent = getInitials(winnerName);

        if (photoEl) {
          photoEl.setAttribute("src", winnerPhoto);
          photoEl.setAttribute("alt", winnerName + " — " + (entry.title || "Champion"));
          photoEl.addEventListener("error", function () {
            photoEl.hidden = true;
            if (fallbackEl) fallbackEl.hidden = false;
          });
        }
      }

      fragment.appendChild(clone);
    });

    grid.textContent = "";
    grid.appendChild(fragment);
  }

  /* -------------------------------------------------------------------------
     6. Royal Decree (renders config.announcements safely if present)
     ------------------------------------------------------------------------- */
  function renderDecree() {
    const container = document.getElementById("decree-container");
    if (!container) return;

    const items = Array.isArray(config.announcements) ? config.announcements : [];
    const validItems = items.filter(function (item) {
      return item && typeof item.title === "string" && item.title.trim();
    });
    if (!validItems.length) return;

    const listEl = document.createElement("div");
    listEl.className = "decree-list";

    validItems.forEach(function (item) {
      const article = document.createElement("article");
      article.className = "decree-item";

      if (typeof item.date === "string" && item.date.trim()) {
        const dateEl = document.createElement("p");
        dateEl.className = "decree-item-date";
        dateEl.textContent = item.date.trim();
        article.appendChild(dateEl);
      }

      const titleEl = document.createElement("h3");
      titleEl.className = "decree-item-title";
      titleEl.textContent = item.title.trim();
      article.appendChild(titleEl);

      if (typeof item.body === "string" && item.body.trim()) {
        const bodyEl = document.createElement("p");
        bodyEl.className = "decree-item-body";
        bodyEl.textContent = item.body.trim();
        article.appendChild(bodyEl);
      }

      listEl.appendChild(article);
    });

    container.textContent = "";
    container.appendChild(listEl);
    container.hidden = false;
  }

  /* -------------------------------------------------------------------------
     6b. Trophy Road — Vertical Scroll-Lit Arenas
     ------------------------------------------------------------------------- */
  function initTrophyRoad() {
    const road = document.getElementById("trophy-road");
    const fill = document.getElementById("road-track-fill");
    const arenas = road ? Array.from(road.querySelectorAll(".road-arena")) : [];
    if (!road || !fill || !arenas.length) return;

    const counter = document.getElementById("road-points");
    const gauge = document.querySelector(".counter-fill");
    const markers = arenas.map(arena => ({
      node: arena.querySelector(".road-node"),
      points: parseInt(arena.querySelector(".arena-pts").textContent, 10)
    }));
    const clamp = value => Math.max(0, Math.min(1, value));

    viewportUpdates.push(function updateRoad() {
      const track = fill.parentElement.getBoundingClientRect();
      if (!reducedMotionQuery.matches && (track.bottom < -120 || track.top > innerHeight + 120)) return;
      const cursor = reducedMotionQuery.matches ? track.bottom : innerHeight * 0.62;
      const bounds = markers.map(({ node }) => node.getBoundingClientRect());
      let start = track.top;
      let points = 0;
      // Count only along the exposed rail so each marker holds its exact total.
      bounds.forEach(({ top, bottom }, i) => {
        const fraction = clamp((cursor - start) / Math.max(1, top - start));
        points += markers[i].points * fraction;
        arenas[i].classList.toggle("is-lit", cursor >= top);
        start = bottom;
      });
      const progress = clamp((cursor - track.top) / Math.max(1, track.height));
      fill.style.setProperty("--road-progress", progress.toFixed(4));
      gauge.style.transform = "scaleX(" + points / 100 + ")";
      const value = String(Math.floor(points));
      if (counter.textContent !== value) counter.textContent = value;
    });
  }

  function initChests() {
    const chests = Array.from(document.querySelectorAll(".chest-item"));
    if (!chests.length) return;

    chests.forEach(function (chest) {
      const btn = chest.querySelector(".chest-trigger");
      if (!btn) return;
      const revealId = btn.getAttribute("aria-controls");
      const reveal = revealId ? document.getElementById(revealId) : null;
      const cue = btn.querySelector(".chest-cue");
      if (!reveal) return;

      btn.addEventListener("click", function () {
        const isOpen = btn.getAttribute("aria-expanded") === "true";
        const nextOpen = !isOpen;
        btn.setAttribute("aria-expanded", nextOpen ? "true" : "false");
        chest.classList.toggle("is-open", nextOpen);
        reveal.hidden = !nextOpen;
        if (cue) {
          cue.textContent = nextOpen ? "Tap to close" : "Tap to open";
        }
      });
    });
  }

  /* -------------------------------------------------------------------------
     6d. Hall of Honour — Battle Meter & Live Leaderboard (doGet)
     ------------------------------------------------------------------------- */
  function createRankCrownSvg(rank) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 18");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "14");
    svg.setAttribute("class", "rank-crown");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");

    const colors = {
      1: { fill: "#e8b949", stroke: "#fff0be" }, // Gold
      2: { fill: "#cbd5e1", stroke: "#f8fafc" }, // Silver
      3: { fill: "#cd7f4a", stroke: "#f3c7a6" }  // Bronze
    };
    const palette = colors[rank];
    if (!palette) return null;

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", "M3 14 L2 5 L8 9 L12 2 L16 9 L22 5 L21 14 Z");
    path.setAttribute("fill", palette.fill);
    path.setAttribute("stroke", palette.stroke);
    path.setAttribute("stroke-width", "1.2");
    path.setAttribute("stroke-linejoin", "round");
    svg.appendChild(path);

    const band = document.createElementNS(svgNS, "rect");
    band.setAttribute("x", "3");
    band.setAttribute("y", "14");
    band.setAttribute("width", "18");
    band.setAttribute("height", "2.6");
    band.setAttribute("rx", "1");
    band.setAttribute("fill", palette.fill);
    svg.appendChild(band);

    return svg;
  }

  function toNum(val) {
    const n = Number(val);
    return Number.isFinite(n) ? n : 0;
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

    function showLive() {
      stateCard.hidden = true;
      liveWrap.hidden = false;
    }

    function setBalance(percent) {
      const share = percent / 100;
      if (tugEldersEl) tugEldersEl.style.transform = "scaleX(" + share + ")";
      if (tugHeirsEl) tugHeirsEl.style.transform = "scaleX(" + (1 - share) + ")";
      if (tugMarkerEl) tugMarkerEl.style.transform = "translateX(" + (percent - 50) + "%)";
    }

    function updateBattleMeter(rows) {
      const elders = rows
        .filter(function (r) { return r && r.division === "Senior"; })
        .sort(function (a, b) { return toNum(b.total) - toNum(a.total); });
      const heirs = rows
        .filter(function (r) { return r && r.division === "Junior"; })
        .sort(function (a, b) { return toNum(b.total) - toNum(a.total); });

      const n = Math.min(10, elders.length, heirs.length);

      if (n === 0) {
        if (eldersAvgEl) eldersAvgEl.textContent = elders.length ? "0.0 avg" : "—";
        if (heirsAvgEl) heirsAvgEl.textContent = heirs.length ? "0.0 avg" : "—";
        setBalance(50);
        if (meterSubEl) {
          meterSubEl.textContent = "Average total of the top N players from each army (max 10)";
        }
        if (meterNoteEl) {
          meterNoteEl.textContent = "Awaiting players from both armies to begin the tug of war.";
        }
        if (tugTrackEl) {
          tugTrackEl.setAttribute("aria-label", "Tug of war bar awaiting players from both armies");
        }
        return;
      }

      let eldersSum = 0;
      let heirsSum = 0;
      for (let i = 0; i < n; i += 1) {
        eldersSum += toNum(elders[i].total);
        heirsSum += toNum(heirs[i].total);
      }

      const eldersAvg = eldersSum / n;
      const heirsAvg = heirsSum / n;
      const combined = eldersAvg + heirsAvg;
      const eldersPct = combined === 0 ? 50 : (eldersAvg / combined) * 100;

      if (eldersAvgEl) eldersAvgEl.textContent = eldersAvg.toFixed(1) + " avg";
      if (heirsAvgEl) heirsAvgEl.textContent = heirsAvg.toFixed(1) + " avg";
      setBalance(eldersPct);
      if (meterSubEl) {
        meterSubEl.textContent =
          "Comparing the average total of the top " + n + " player" + (n === 1 ? "" : "s") + " per army";
      }

      let note = "Dead heat between The Elders and The Heirs!";
      if (eldersAvg > heirsAvg) {
        note = "The Elders lead by " + (eldersAvg - heirsAvg).toFixed(1) + " average points.";
      } else if (heirsAvg > eldersAvg) {
        note = "The Heirs lead by " + (heirsAvg - eldersAvg).toFixed(1) + " average points.";
      }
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
        .filter(function (row) {
          return row && row.division === activeDivision && row.category === activeCategory;
        })
        .sort(function (a, b) {
          const totalDiff = toNum(b.total) - toNum(a.total);
          if (totalDiff !== 0) return totalDiff;
          return toNum(a.time) - toNum(b.time);
        });

      if (caption) {
        caption.textContent = activeDivision + " " + activeCategory + " leaderboard";
      }

      if (panel) {
        panel.setAttribute("data-faction", activeDivision === "Junior" ? "heirs" : "elders");
      }

      const group = activeDivision + activeCategory;
      const previous = new Map();
      const names = new Map();
      // The public feed has no stable ID. Only match unique names within one tab.
      if (previousGroup === group) {
        for (const row of tbody.rows) {
          const name = row.cells[1].textContent;
          previous.set(name, previous.has(name) ? null : {
            top: row.getBoundingClientRect().top,
            scores: Array.from(row.cells).slice(2).map(cell => toNum(cell.textContent))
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
      filtered.forEach(function (player, idx) {
        const rank = idx + 1;
        const tr = document.createElement("tr");
        tr.className = "banner-row" + (rank <= 3 ? " rank-row--" + rank : "");

        // Rank cell: Top 3 get 3 gold, 2 silver, and 1 bronze crown!
        const tdRank = document.createElement("td");
        tdRank.className = "col-rank";
        const rankWrap = document.createElement("span");
        rankWrap.className = "rank-cell";
        const crownCount = rank === 1 ? 3 : rank === 2 ? 2 : rank === 3 ? 1 : 0;
        if (crownCount > 0) {
          const crownsWrap = document.createElement("span");
          crownsWrap.className = "rank-crowns";
          crownsWrap.setAttribute("aria-label", crownCount + " crown" + (crownCount === 1 ? "" : "s"));
          for (let c = 0; c < crownCount; c += 1) {
            const crown = createRankCrownSvg(rank);
            if (crown) crownsWrap.appendChild(crown);
          }
          rankWrap.appendChild(crownsWrap);
        }
        const rankNum = document.createElement("span");
        rankNum.className = "rank-num";
        rankNum.textContent = "#" + String(rank);
        rankWrap.appendChild(rankNum);
        tdRank.appendChild(rankWrap);
        tr.appendChild(tdRank);

        // Name cell (textContent only)
        const tdName = document.createElement("td");
        tdName.className = "col-name";
        tdName.textContent = typeof player.name === "string" && player.name.trim()
          ? player.name.trim()
          : "Unnamed";
        tr.appendChild(tdName);

        // R1..R4
        ["r1", "r2", "r3", "r4"].forEach(function (key) {
          const td = document.createElement("td");
          td.textContent = String(toNum(player[key]));
          tr.appendChild(td);
        });

        // Total
        const tdTotal = document.createElement("td");
        tdTotal.className = "col-total";
        tdTotal.textContent = String(toNum(player.total));
        tr.appendChild(tdTotal);

        const name = tdName.textContent;
        names.set(name, (names.get(name) || 0) + 1);
        updates.push({ tr, name });
        frag.appendChild(tr);
      });

      tbody.appendChild(frag);
      if (reducedMotionQuery.matches || !tableWrap || !("IntersectionObserver" in window)) return;

      const counts = [];
      const moves = [];
      for (const { tr, name } of updates) {
        const old = names.get(name) === 1 && previous.get(name);
        if (old && tableWrap.classList.contains("in-view")) {
          const delta = old.top - tr.getBoundingClientRect().top;
          if (delta) moves.push({ tr, delta });
        }
        for (let i = 2; i < tr.cells.length; i++) {
          const cell = tr.cells[i];
          const to = toNum(cell.textContent);
          const from = old ? old.scores[i - 2] : 0;
          if (from !== to) counts.push({ cell, from, to, integer: Number.isInteger(to) && Number.isInteger(from) });
        }
      }
      if (!moves.length && !counts.length) return;
      let start;
      scoreFrame = function (now) {
        const visible = tableWrap.classList.contains("in-view");
        if (!visible && start === undefined && !reducedMotionQuery.matches) return false;
        if (start === undefined) start = now;
        const t = visible && !reducedMotionQuery.matches ? Math.min(1, (now - start) / 650) : 1;
        const remaining = Math.pow(1 - t, 3);
        for (const { tr, delta } of moves) {
          tr.style.translate = t === 1 ? "" : "0 " + delta * remaining + "px";
        }
        for (const { cell, from, to, integer } of counts) {
          const current = to + (from - to) * remaining;
          const value = String(t === 1 ? to : integer ? Math.round(current) : current.toFixed(1));
          if (cell.textContent !== value) cell.textContent = value;
        }
        if (t === 1) scoreFrame = null;
        return t < 1;
      };
      scheduleFrame();
    }

    function selectTab(tab) {
      activeDivision = tab.getAttribute("data-division") || "Senior";
      activeCategory = tab.getAttribute("data-category") || "King";

      tabs.forEach(function (t) {
        const selected = t === tab;
        t.classList.toggle("is-active", selected);
        t.setAttribute("aria-selected", selected ? "true" : "false");
        t.setAttribute("tabindex", selected ? "0" : "-1");
      });

      if (panel && tab.id) {
        panel.setAttribute("aria-labelledby", tab.id);
      }

      if (hasLoadedVisible) {
        renderTable();
      }
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener("click", function () {
        selectTab(tab);
      });

      tab.addEventListener("keydown", function (event) {
        let nextIndex = null;
        if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
        else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = tabs.length - 1;

        if (nextIndex !== null) {
          event.preventDefault();
          tabs[nextIndex].focus();
          selectTab(tabs[nextIndex]);
        }
      });
    });

    function fetchLeaderboard() {
      if (isFetching) return;

      if (!apiUrl) {
        showState(
          "Sealed",
          "The scrolls are sealed",
          "Standings will appear here once the leaderboard URL is configured in config.js."
        );
        if (updatedEl) updatedEl.textContent = "Not yet connected";
        if (refreshBtn) refreshBtn.disabled = true;
        return;
      }

      isFetching = true;
      if (refreshBtn) {
        refreshBtn.disabled = true;
        refreshBtn.classList.add("is-loading");
      }
      if (refreshLabel) refreshLabel.textContent = "Refreshing...";

      if (!hasLoadedVisible) {
        showState("Loading", "Unrolling the chronicle...", "Fetching the latest standings from the royal ledger.");
      }

      const sep = apiUrl.indexOf("?") === -1 ? "?" : "&";
      const requestUrl = apiUrl + sep + "_=" + Date.now();

      fetch(requestUrl, { method: "GET" })
        .then(function (response) {
          if (!response.ok) {
            throw new Error("HTTP " + response.status);
          }
          return response.json();
        })
        .then(function (data) {
          if (!data || typeof data !== "object") {
            throw new Error("Invalid response");
          }

          if (updatedEl) {
            const stamp = new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit"
            });
            updatedEl.textContent = "Updated " + stamp + " · refreshes every 60s";
          }

          if (data.visible !== true) {
            hasLoadedVisible = false;
            allRows = [];
            showState(
              "Sealed",
              "The scrolls are sealed",
              "Scores remain hidden until the organisers unseal the leaderboard."
            );
            return;
          }

          hasLoadedVisible = true;
          allRows = Array.isArray(data.rows) ? data.rows : [];
          if (warningEl) warningEl.hidden = true;
          showLive();
          updateBattleMeter(allRows);
          renderTable();
        })
        .catch(function () {
          if (!hasLoadedVisible) {
            showState(
              "Unavailable",
              "Could not reach the chronicle",
              "Unable to load standings right now. Press Refresh to try again."
            );
            if (updatedEl) updatedEl.textContent = "Last attempt failed";
          } else if (warningEl) {
            warningEl.textContent = "Could not refresh standings just now. Showing last loaded results.";
            warningEl.hidden = false;
          }
        })
        .finally(function () {
          isFetching = false;
          if (refreshBtn) {
            refreshBtn.disabled = false;
            refreshBtn.classList.remove("is-loading");
          }
          if (refreshLabel) refreshLabel.textContent = "Refresh";
        });
    }

    if (refreshBtn) {
      refreshBtn.addEventListener("click", fetchLeaderboard);
    }

    fetchLeaderboard();

    if (apiUrl) {
      window.setInterval(fetchLeaderboard, 60000);
    }
  }

  /* -------------------------------------------------------------------------
     6e. Join Enlistment Scroll Form (doPost as text/plain JSON)
     ------------------------------------------------------------------------- */
  function initJoinForm() {
    const form = document.getElementById("enlist-form");
    const banner = document.getElementById("recruit-banner");
    const recruitSub = document.getElementById("recruit-sub");
    const victoryCard = document.getElementById("enlist-victory");
    const victoryHeading = document.getElementById("victory-heading");
    const victoryMessage = document.getElementById("victory-message");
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

    const apiUrl = typeof config.apiUrl === "string" ? config.apiUrl.trim() : "";
    const isOpen = config.registrationOpen === true;
    const controls = Array.from(form.querySelectorAll("input, select, button"));

    function setFeedback(kind, message) {
      if (!feedback) return;
      feedback.className = "enlist-feedback " + (kind === "success" ? "is-success" : "is-error");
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
        armyNote.textContent = "1st & 2nd Years · Sapphire & Silver";
        armyPreview.hidden = false;
        if (banner) banner.setAttribute("data-army", "heirs");
        if (recruitSub) recruitSub.textContent = "The Heirs · Sapphire & Silver";
      } else if (year === 3 || year === 4) {
        armyPreview.className = "army-preview army-preview--elders";
        armyBadge.textContent = "The Elders";
        armyNote.textContent = "3rd & 4th Years · Crimson & Gold";
        armyPreview.hidden = false;
        if (banner) banner.setAttribute("data-army", "elders");
        if (recruitSub) recruitSub.textContent = "The Elders · Crimson & Gold";
      } else {
        armyPreview.hidden = true;
        if (banner) banner.setAttribute("data-army", "neutral");
        if (recruitSub) recruitSub.textContent = "Select your year to reveal your army colours";
      }
    }

    const fields = Array.from(form.querySelectorAll(".form-field")).map(group => {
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
        inputs.forEach(input => {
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
        const valid = name === "year" ? /^[1-4]$/.test(value)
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
      victoryResetBtn.addEventListener("click", function () {
        if (victoryCard) victoryCard.hidden = true;
        form.hidden = false;
        form.reset();
        updateArmyPreview();
        clearFeedback();
        fields[0].input.focus();
      });
    }

    if (yearSelect) {
      yearSelect.addEventListener("change", updateArmyPreview);
    }

    // Handle closed registration or missing API URL
    if (!isOpen || !apiUrl) {
      if (statusPill) {
        statusPill.textContent = isOpen ? "Connection Pending" : "Registration Closed";
        statusPill.classList.remove("is-open");
      }
      if (noticeBox && statusText) {
        if (!isOpen && !apiUrl) {
          statusText.textContent = "Registration is currently closed and the enlistment service is not connected yet.";
        } else if (!isOpen) {
          statusText.textContent = "Registration is currently closed.";
        } else {
          statusText.textContent = "The registration endpoint (apiUrl) is empty in config.js. Submissions are disabled until connected.";
        }
        noticeBox.hidden = false;
      }
      controls.forEach(function (el) {
        el.disabled = true;
      });
      return;
    }

    if (statusPill) {
      statusPill.textContent = "Registration Open";
      statusPill.classList.add("is-open");
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      clearFeedback();

      if (submitBtn.disabled) return;
      const invalid = fields.filter(field => !field.validate());
      if (invalid.length) {
        invalid[0].input.focus();
        return;
      }

      const payload = Object.fromEntries(fields.map(({ name }) =>
        [name, form.elements.namedItem(name).value.trim()]
      ));
      payload.year = Number(payload.year);
      controls.forEach(control => { control.disabled = true; });
      submitBtn.setAttribute("aria-busy", "true");
      if (submitLabel) submitLabel.textContent = "Sending Enlistment...";

      fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=utf-8"
        },
        body: JSON.stringify(payload)
      })
        .then(function (response) {
          if (!response.ok) throw new Error("Registration unavailable");
          return response.json().catch(function () {
            throw new Error("Invalid server response.");
          });
        })
        .then(function (data) {
          if (data && data.ok === true) {
            const armyName = payload.year === 3 || payload.year === 4 ? "Elders" : "Heirs";
            const armyKey = armyName === "Elders" ? "elders" : "heirs";
            const serverMsg = "Registration confirmed!";

            if (banner) banner.setAttribute("data-army", armyKey);
            if (victoryHeading) victoryHeading.textContent = "You have joined the " + armyName;
            if (victoryMessage) victoryMessage.textContent = serverMsg;
            if (victoryCard) {
              form.hidden = true;
              victoryCard.hidden = false;
              victoryCard.focus();
            } else {
              setFeedback("success", serverMsg);
            }
            form.reset();
          } else {
            const msg = data && typeof data.message === "string" && data.message.trim()
              ? data.message.trim()
              : "Registration could not be completed. Please try again.";
            const duplicate = /^(This USN|This HackerRank ID) is already registered[.]$/i.test(msg) &&
              fields.find(field => field.name === (/HackerRank/i.test(msg) ? "hackerrank_id" : "usn"));
            if (duplicate) {
              duplicate.report(msg);
            } else {
              const safeMessage = [payload.usn, payload.hackerrank_id].some(value => msg.includes(value))
                ? "Registration could not be completed. Please check your details." : msg;
              setFeedback("error", safeMessage);
            }
          }
        })
        .catch(function () {
          setFeedback(
            "error",
            "Could not reach the enlistment server. Please check your connection and try again."
          );
        })
        .finally(function () {
          controls.forEach(control => { control.disabled = false; });
          const invalid = form.querySelector('[aria-invalid="true"]');
          if (invalid) invalid.focus();
          submitBtn.removeAttribute("aria-busy");
          if (submitLabel) submitLabel.textContent = "Seal My Enlistment";
        });
    });
  }

  /* -------------------------------------------------------------------------
     7. Mobile Navigation Drawer & Active Section Tracking
     ------------------------------------------------------------------------- */
  function initNavigation() {
    const header = document.getElementById("site-header");
    const toggle = document.getElementById("nav-toggle");
    const nav = document.getElementById("primary-nav");
    const links = header ? Array.from(header.querySelectorAll(".nav-link")) : [];

    function closeMenu() {
      if (!toggle || !nav) return;
      toggle.setAttribute("aria-expanded", "false");
      nav.classList.remove("is-open");
    }

    const progress = header.querySelector(".scroll-progress");
    const sections = Array.from(document.querySelectorAll("main > section[id]"));
    let current;
    viewportUpdates.push(() => {
      const end = document.documentElement.scrollHeight - innerHeight;
      const fraction = Math.max(0, Math.min(1, scrollY / Math.max(1, end)));
      const marker = header.offsetHeight + innerHeight * 0.2;
      let active = sections[0];
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= marker) active = section;
      }
      if (scrollY >= end - 1) active = sections[sections.length - 1];
      header.classList.toggle("is-scrolled", scrollY > 40);
      progress.style.transform = "scaleX(" + fraction + ")";
      if (active === current) return;
      current = active;
      links.forEach(link => {
        const selected = link.hash === "#" + active.id;
        link.classList.toggle("is-active", selected);
        if (selected) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    });

    if (toggle && nav) {
      toggle.addEventListener("click", function () {
        const expanded = toggle.getAttribute("aria-expanded") === "true";
        toggle.setAttribute("aria-expanded", expanded ? "false" : "true");
        nav.classList.toggle("is-open", !expanded);
      });

      links.forEach(function (link) {
        link.addEventListener("click", closeMenu);
      });

      document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && nav.classList.contains("is-open")) {
          closeMenu();
          toggle.focus();
        }
      });

      document.addEventListener("click", function (event) {
        if (header && !header.contains(event.target)) {
          closeMenu();
        }
      });
    }

    matchMedia("(min-width: 1200px)").addEventListener("change", closeMenu);
    header.addEventListener("focusout", event => {
      if (!header.contains(event.relatedTarget)) closeMenu();
    });
  }

  /* -------------------------------------------------------------------------
     Initialize
     ------------------------------------------------------------------------- */
  hydrateConfigContent();
  renderThrones();
  renderDecree();
  initTrophyRoad();
  initChests();
  initHallOfHonour();
  initJoinForm();
  initNavigation();
  initArmies();
  initMotion();
})();
