# CodeCrown: Battle for the Crown 2026 — Project Brief

## Project
Public website for **"CodeCrown: Battle for the Crown 2026"**, an individual coding competition by **Club RUDRA** (Resourceful Unit for Data Research and Analytics), **RV University**.

- **Date:** To be announced
- **Registration deadline:** To be announced

## Format & Winners
- **Teams (for spirit only):**
  - **THE ELDERS** — 3rd and 4th years (crimson and gold)
  - **THE HEIRS** — 1st and 2nd years (emerald and silver)
- **Four Winners:**
  1. Senior King
  2. Senior Queen
  3. Junior King
  4. Junior Queen

## Theme & Visual Design
- **Theme:** Royal tournament in a fantasy castle (**NOT** Halloween).
- **Colours:**
  - Midnight royal blue: `#0b1030`
  - Gold: `#e8b949`
  - Parchment: `#f3e6c4`
  - Cyan (RUDRA accent): `#17b4e3`
  - THE ELDERS: crimson and gold
  - THE HEIRS: emerald and silver
- **Fonts:** `Cinzel` for headings, `Inter` for body text.
- **Logos (`assets/`):**
  - `rudra-logo.png` has a black background — display it in a circle.
  - `rvu-logo.png` is dark — place it on a white or parchment plate.

## Technical Requirements
- Plain HTML, CSS, and JavaScript. No framework, no build step. Must run on GitHub Pages.
- **Files:**
  - `index.html`
  - `style.css`
  - `app.js`
  - `config.js`
  - `assets/`
  - `apps-script/Code.gs`
- Everything organisers edit (date, deadline, API URL, registration open/closed, winners, announcements) lives in `config.js` with comments.

## Quality & Safety Standards
- Responsive from `360px` phone width to desktop.
- Keyboard accessible.
- Readable contrast.
- Respects `prefers-reduced-motion`.
- All art is original inline SVG or CSS; no copyrighted characters.
- Never invent participants, scores, dates, or prizes — show empty states instead.
- Render user-supplied text on the page with `textContent`, never `innerHTML`.
