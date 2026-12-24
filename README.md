# CodeCrown: Battle for the Crown 2026

Public website for **CodeCrown: Battle for the Crown 2026**, an individual coding competition by **Club RUDRA** (Resourceful Unit for Data Research and Analytics), **RV University**.

Built with plain HTML, CSS, and JavaScript (no framework, no build step) — ready for GitHub Pages.

## Project Structure

- `index.html` — main page structure, inline SVG art, Quest map, Decree scroll, and templates
- `style.css` — theme palette, animations, responsive layout (`360px` to desktop), and `prefers-reduced-motion` support
- `app.js` — client-side interactivity and safe DOM rendering (`textContent`, never `innerHTML`)
- `config.js` — organiser-editable settings (date, deadline, API URL, registration status, winners, announcements)
- `assets/` — club/university logos (`rudra-logo.png`, `rvu-logo.png`) and `assets/winners/` for crowned portraits
- `apps-script/Code.gs` — Google Apps Script backend bound to a Google Sheet

---

## Deploying the Google Apps Script Backend

1. **Create the Google Sheet**
   - Go to Google Sheets and create a new blank spreadsheet (e.g. *CodeCrown 2026 Backend*).

2. **Add the Script**
   - In the spreadsheet menu, click **Extensions → Apps Script**.
   - Replace the default code in `Code.gs` with the full contents of [`apps-script/Code.gs`](apps-script/Code.gs).
   - Click **Save** (`Ctrl+S`).

3. **Run `setup()` Once**
   - In the Apps Script toolbar dropdown, select **`setup`** and click **Run**.
   - When prompted, grant the requested spreadsheet permissions (if Google shows an "unverified app" warning, click **Advanced → Go to <project name> (unsafe) → Allow** since it is your own script).
   - Verify the spreadsheet now has these tabs with headers:
     - `Signups`: `timestamp`, `name`, `usn`, `year`, `category`, `hackerrank_id`
     - `R1`, `R2`, `R3`, `R4`: `hackerrank_id`, `score`, `time_seconds`
     - `Settings`: `leaderboard_visible` (`FALSE`), `registration_open` (`TRUE`)

4. **Deploy as a Web App**
   - Click **Deploy → New deployment**.
   - Click the gear icon next to **Select type** and choose **Web app**.
   - Set:
     - **Description:** `CodeCrown 2026 v1` (or any label)
     - **Execute as:** **Me**
     - **Who has access:** **Anyone**
   - Click **Deploy** and authorize if prompted.
   - Copy the generated **Web app URL** (ends with `/exec`).

5. **Connect the URL in `config.js`**
   - Open `config.js` and paste the URL into `apiUrl`:
     ```js
     apiUrl: "https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec",
     ```
   - Commit and push your changes to update the GitHub Pages site.

> **Important — Updating the Script Later**
> Editing `Code.gs` does **not** automatically update the live Web app URL. Every time you edit the script, you must deploy a **new version**:
> **Deploy → Manage deployments → Edit (pencil icon) → Version: New version → Deploy**.

---

## Organiser Controls

### Settings Tab
- `registration_open`: Set to `TRUE` to accept signups via `doPost`, or `FALSE` to reject new signups.
- `leaderboard_visible`: Set to `FALSE` to hide scores (`doGet` returns `{ "visible": false }`), or `TRUE` to publish the joined leaderboard (`name`, `division`, `category`, `r1`–`r4`, `total`, `time`, plus an `unmatched` count).

### Checking Unmatched Scores
- After pasting round exports (`hackerrank_id`, `score`, `time_seconds`) into `R1`–`R4`, select **`checkUnmatched`** in the Apps Script editor and click **Run**.
- Open **Execution log** to see any HackerRank IDs that do not match a signup row (and any duplicate IDs in the same round that were ignored).

### Updating Event Details & Winners
- All website text organisers edit (event date, registration deadline, API URL, `registrationOpen`, winners, and announcements) lives in `config.js`.
- Winner photos go in `assets/winners/` using relative paths without a leading slash (e.g. `"assets/winners/senior-queen.jpg"`).
