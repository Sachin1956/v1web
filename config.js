/**
 * CodeCrown: Battle for the Crown — Organiser Configuration
 * ---------------------------------------------------------------------------
 * Everything organisers need to edit lives in this file.
 * Edit values carefully (keep quotes around text and commas between items).
 * After saving, commit and push to update the GitHub Pages site.
 *
 * IMPORTANT:
 * - Never use leading slashes for image paths (use "assets/winners/name.jpg",
 *   NOT "/assets/winners/name.jpg") so images work properly on GitHub Pages.
 * - Leave fields blank ("") until official information is confirmed.
 */

window.CODECROWN_CONFIG = {
  // Event identity
  eventName: "CodeCrown",
  eventSubtitle: "Battle for the Crown",
  eventYear: "2026", // Leave blank to omit the year.
  organiser: "Club RUDRA",
  organiserFull: "Resourceful Unit for Data Research and Analytics",
  institution: "RV University",

  // Official schedule details — edit when confirmed
  // Countdown accepts YYYY-MM-DD or an ISO timestamp with T and HH:mm.
  // Dates start at midnight. Times default to India time unless Z or an offset is supplied.
  date: "To be announced",
  registrationDeadline: "To be announced",
  venue: "To be announced",

  // Registration backend & status (Google Apps Script Web App URL)
  apiUrl: "https://script.google.com/macros/s/AKfycbzZNZ0WC2IzU4sI_tFZkgWNj8tsU9i6LKZTtXDJQFNEFllC9EA3ZC0RsbUdhW_cT7O7/exec",
  registrationOpen: true,

  /**
   * Four Thrones (Winners)
   * ----------------------
   * Leave `name` and `photo` empty ("") to display the empty throne and
   * mystery silhouette.
   *
   * When a winner is crowned, fill in BOTH `name` and `photo`.
   * Place winner portraits inside `assets/winners/`, e.g.:
   *   name: "Aditi Sharma",
   *   photo: "assets/winners/senior-queen.jpg",
   */
  winners: [
    {
      id: "senior-king",
      title: "Senior King",
      division: "The Elders · 3rd & 4th Years",
      faction: "elders",
      name: "",
      photo: ""
    },
    {
      id: "senior-queen",
      title: "Senior Queen",
      division: "The Elders · 3rd & 4th Years",
      faction: "elders",
      name: "",
      photo: ""
    },
    {
      id: "junior-king",
      title: "Junior King",
      division: "The Rising · 1st & 2nd Years",
      faction: "heirs",
      name: "",
      photo: ""
    },
    {
      id: "junior-queen",
      title: "Junior Queen",
      division: "The Rising · 1st & 2nd Years",
      faction: "heirs",
      name: "",
      photo: ""
    }
  ],

  /**
   * Royal Decree (Announcements)
   * ----------------------------
   * Future announcements will appear in the Decree section.
   * Example entry:
   *   { date: "Date", title: "Sample Title", body: "Message text." }
   */
  announcements: []
};
