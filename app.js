/**
 * CodeCrown: Battle for the Crown 2026 — Client Script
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
  function hydrateConfigContent() {
    setText("hero-title", config.eventName, "CodeCrown");
    setText("hero-subtitle", config.eventSubtitle, "Battle for the Crown 2026");

    const organiser = config.organiser || "Club RUDRA";
    const institution = config.institution || "RV University";
    setText("hero-eyebrow", organiser + " · " + institution, "Club RUDRA · RV University");

    const eventDate = config.date || "To be announced";
    const deadline = config.registrationDeadline || "To be announced";
    setText("hero-date", eventDate, "To be announced");
    setText("join-date", eventDate, "To be announced");
    setText("join-deadline", deadline, "To be announced");
  }

  /* -------------------------------------------------------------------------
     2. Subtle Hero Scroll Parallax (disabled for prefers-reduced-motion)
     ------------------------------------------------------------------------- */
  function initHeroParallax() {
    const hero = document.getElementById("home");
    const media = document.getElementById("hero-media");
    if (!hero || !media || reducedMotionQuery.matches) return;

    let ticking = false;

    function updateParallax() {
      ticking = false;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const heroH = hero.offsetHeight || 700;
      if (scrollY > heroH * 1.2) return;
      const offset = Math.min(Math.max(scrollY * 0.16, 0), 90);
      media.style.setProperty("--hero-parallax", offset.toFixed(1) + "px");
    }

    window.addEventListener(
      "scroll",
      function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(updateParallax);
      },
      { passive: true }
    );

    updateParallax();
  }

  /* -------------------------------------------------------------------------
     3. Slow Drifting Embers in Hero Background
     ------------------------------------------------------------------------- */
  function initEmbers() {
    const layer = document.getElementById("embers-layer");
    if (!layer || reducedMotionQuery.matches) return;

    const count = 14;
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < count; i += 1) {
      const ember = document.createElement("span");
      const isCyan = i % 5 === 0;
      const size = 2.5 + Math.random() * 4.2;
      const left = Math.random() * 100;
      const duration = 10 + Math.random() * 10;
      const delay = -Math.random() * duration;
      const drift = (Math.random() - 0.5) * 74;
      const opacity = 0.42 + Math.random() * 0.42;

      ember.className = "ember " + (isCyan ? "ember--cyan" : "ember--gold");
      ember.style.width = size.toFixed(1) + "px";
      ember.style.height = size.toFixed(1) + "px";
      ember.style.left = left.toFixed(2) + "%";
      ember.style.animationDuration = duration.toFixed(2) + "s";
      ember.style.animationDelay = delay.toFixed(2) + "s";
      ember.style.setProperty("--ember-drift", drift.toFixed(1) + "px");
      ember.style.setProperty("--ember-opacity", opacity.toFixed(2));

      fragment.appendChild(ember);
    }

    layer.appendChild(fragment);
  }

  /* -------------------------------------------------------------------------
     4. Armies Split-Screen Interaction (Hover, Tap, Keyboard)
     ------------------------------------------------------------------------- */
  function initArmies() {
    const arena = document.getElementById("armies-arena");
    if (!arena) return;

    // Slide each army in from left/right when scrolled into view
    if (reducedMotionQuery.matches || !("IntersectionObserver" in window)) {
      arena.classList.add("is-visible");
    } else {
      const revealObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            arena.classList.add("is-visible");
            revealObserver.unobserve(arena);
          });
        },
        { threshold: 0.16 }
      );
      revealObserver.observe(arena);
    }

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

    if (reducedMotionQuery.matches) {
      fill.style.setProperty("--road-progress", "1");
      arenas.forEach(function (arena) {
        arena.classList.add("is-lit");
      });
      return;
    }

    let ticking = false;

    function updateRoad() {
      ticking = false;
      const rect = road.getBoundingClientRect();
      const triggerY = window.innerHeight * 0.72;
      const progressRaw = (triggerY - rect.top) / Math.max(rect.height - 90, 1);
      const scale = Math.max(0, Math.min(1, progressRaw));
      fill.style.setProperty("--road-progress", scale.toFixed(3));

      arenas.forEach(function (arena) {
        const node = arena.querySelector(".road-node") || arena;
        const nodeRect = node.getBoundingClientRect();
        const nodeMid = nodeRect.top + nodeRect.height * 0.5;
        if (nodeMid <= triggerY) {
          arena.classList.add("is-lit");
        } else {
          arena.classList.remove("is-lit");
        }
      });
    }

    window.addEventListener(
      "scroll",
      function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(updateRoad);
      },
      { passive: true }
    );
    window.addEventListener("resize", updateRoad, { passive: true });
    updateRoad();
  }

  /* -------------------------------------------------------------------------
     6b2. Chests — Tap / Keyboard to Open Treasure Chests
     ------------------------------------------------------------------------- */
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
     6c. Laws — Keyboard-Accessible Tabbed Stone Tablets
     ------------------------------------------------------------------------- */
  function initLawTablets() {
    const shell = document.getElementById("law-tablets");
    if (!shell) return;

    const tabs = Array.from(shell.querySelectorAll(".tablet-tab"));
    const panels = Array.from(shell.querySelectorAll(".stone-tablet"));
    if (!tabs.length || !panels.length) return;

    function activateTab(activeTab) {
      const targetId = activeTab.getAttribute("aria-controls");

      tabs.forEach(function (tab) {
        const isSelected = tab === activeTab;
        tab.classList.toggle("is-active", isSelected);
        tab.setAttribute("aria-selected", isSelected ? "true" : "false");
        tab.setAttribute("tabindex", isSelected ? "0" : "-1");
      });

      panels.forEach(function (panel) {
        panel.hidden = panel.id !== targetId;
      });
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener("click", function () {
        activateTab(tab);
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
          activateTab(tabs[nextIndex]);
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

    function showState(tag, title, text) {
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
        if (tugEldersEl) tugEldersEl.style.width = "50%";
        if (tugHeirsEl) tugHeirsEl.style.width = "50%";
        if (tugMarkerEl) tugMarkerEl.style.left = "50%";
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
      const markerPct = Math.max(6, Math.min(94, eldersPct));

      if (eldersAvgEl) eldersAvgEl.textContent = eldersAvg.toFixed(1) + " avg";
      if (heirsAvgEl) heirsAvgEl.textContent = heirsAvg.toFixed(1) + " avg";
      if (tugEldersEl) tugEldersEl.style.width = eldersPct.toFixed(1) + "%";
      if (tugHeirsEl) tugHeirsEl.style.width = (100 - eldersPct).toFixed(1) + "%";
      if (tugMarkerEl) tugMarkerEl.style.left = markerPct.toFixed(1) + "%";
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

      tbody.textContent = "";

      if (!filtered.length) {
        if (tableWrap) tableWrap.hidden = true;
        if (emptyTabEl) emptyTabEl.hidden = false;
        return;
      }

      if (tableWrap) tableWrap.hidden = false;
      if (emptyTabEl) emptyTabEl.hidden = true;

      const frag = document.createDocumentFragment();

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

        frag.appendChild(tr);
      });

      tbody.appendChild(frag);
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

    if (victoryResetBtn) {
      victoryResetBtn.addEventListener("click", function () {
        if (victoryCard) victoryCard.hidden = true;
        form.hidden = false;
        form.reset();
        updateArmyPreview();
        clearFeedback();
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

      const nameInput = document.getElementById("reg-name");
      const usnInput = document.getElementById("reg-usn");
      const hrInput = document.getElementById("reg-hr");
      const categoryChecked = form.querySelector("input[name='category']:checked");

      const name = nameInput ? nameInput.value.trim() : "";
      const usn = usnInput ? usnInput.value.trim() : "";
      const yearStr = yearSelect ? yearSelect.value.trim() : "";
      const category = categoryChecked ? categoryChecked.value.trim() : "";
      const hackerrankId = hrInput ? hrInput.value.trim() : "";

      if (name.length < 2 || name.length > 80) {
        setFeedback("error", "Please enter your full name (2 to 80 characters).");
        if (nameInput) nameInput.focus();
        return;
      }
      if (usn.length < 5 || usn.length > 20) {
        setFeedback("error", "Please enter a valid USN (5 to 20 characters).");
        if (usnInput) usnInput.focus();
        return;
      }
      if (!/^[1-4]$/.test(yearStr)) {
        setFeedback("error", "Please select your year (1 to 4).");
        if (yearSelect) yearSelect.focus();
        return;
      }
      if (category !== "King" && category !== "Queen") {
        setFeedback("error", "Please choose the crown you fight for: King or Queen.");
        return;
      }
      if (hackerrankId.length < 1 || hackerrankId.length > 50) {
        setFeedback("error", "Please enter your HackerRank ID (1 to 50 characters).");
        if (hrInput) hrInput.focus();
        return;
      }

      const payload = {
        name: name,
        usn: usn,
        year: parseInt(yearStr, 10),
        category: category,
        hackerrank_id: hackerrankId
      };

      submitBtn.disabled = true;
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
          return response.json().catch(function () {
            throw new Error("Invalid server response.");
          });
        })
        .then(function (data) {
          if (data && data.ok === true) {
            const armyName = payload.year === 3 || payload.year === 4 ? "Elders" : "Heirs";
            const armyKey = armyName === "Elders" ? "elders" : "heirs";
            const serverMsg = typeof data.message === "string" && data.message.trim()
              ? data.message.trim()
              : "Registration confirmed!";

            if (banner) banner.setAttribute("data-army", armyKey);
            if (victoryHeading) victoryHeading.textContent = "You have joined the " + armyName;
            if (victoryMessage) victoryMessage.textContent = serverMsg;
            if (victoryCard) {
              form.hidden = true;
              victoryCard.hidden = false;
            } else {
              setFeedback("success", serverMsg);
            }
            form.reset();
          } else {
            const msg = data && typeof data.message === "string" && data.message.trim()
              ? data.message.trim()
              : "Registration could not be completed. Please try again.";
            setFeedback("error", msg);
          }
        })
        .catch(function () {
          setFeedback(
            "error",
            "Could not reach the enlistment server. Please check your connection and try again."
          );
        })
        .finally(function () {
          submitBtn.disabled = false;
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
    const links = nav ? Array.from(nav.querySelectorAll(".nav-link")) : [];

    function closeMenu() {
      if (!toggle || !nav) return;
      toggle.setAttribute("aria-expanded", "false");
      nav.classList.remove("is-open");
    }

    function updateHeaderSurface() {
      if (!header) return;
      const scrolled = (window.scrollY || window.pageYOffset || 0) > 40;
      header.classList.toggle("is-scrolled", scrolled);
    }

    updateHeaderSurface();
    window.addEventListener("scroll", updateHeaderSurface, { passive: true });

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
        if (event.key === "Escape") {
          closeMenu();
        }
      });

      document.addEventListener("click", function (event) {
        if (header && !header.contains(event.target)) {
          closeMenu();
        }
      });
    }

    // Highlight active section while scrolling
    if (!("IntersectionObserver" in window) || !links.length) return;

    const sectionMap = new Map();
    links.forEach(function (link) {
      const href = link.getAttribute("href");
      if (!href || !href.startsWith("#")) return;
      const target = document.getElementById(href.slice(1));
      if (target) sectionMap.set(target, link);
    });

    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          const activeLink = sectionMap.get(entry.target);
          if (!activeLink) return;
          links.forEach(function (link) {
            link.classList.toggle("is-active", link === activeLink);
          });
        });
      },
      {
        rootMargin: "-35% 0px -55% 0px",
        threshold: 0
      }
    );

    sectionMap.forEach(function (_link, section) {
      observer.observe(section);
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
  initLawTablets();
  initHallOfHonour();
  initJoinForm();
  initNavigation();
  initEmbers();
  initArmies();
  initHeroParallax();
})();
