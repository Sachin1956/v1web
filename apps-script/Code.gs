/**
 * CodeCrown: Battle for the Crown 2026 — Google Apps Script Backend
 * ---------------------------------------------------------------------------
 * Bound to a Google Sheet. Serves:
 *   - doPost(e): participant registration (JSON sent as text/plain)
 *   - doGet(e) : public leaderboard JSON (when Settings.leaderboard_visible = TRUE)
 *   - setup()  : creates Signups, R1..R4, and Settings tabs with headers
 *   - checkUnmatched(): logs score rows whose HackerRank ID is not in Signups
 *
 * IMPORTANT: After editing this script, you MUST deploy a NEW VERSION
 * (Deploy > Manage deployments > Edit > Version: New version > Deploy)
 * for the live Web app URL to run your updated code.
 */

var SHEET_SIGNUPS = "Signups";
var ROUND_SHEETS = ["R1", "R2", "R3", "R4"];
var SHEET_SETTINGS = "Settings";

var SIGNUPS_HEADERS = [
  "timestamp",
  "name",
  "usn",
  "year",
  "category",
  "hackerrank_id"
];

var ROUND_HEADERS = [
  "hackerrank_id",
  "score",
  "time_seconds"
];

var SETTINGS_HEADERS = ["setting", "value"];

var DEFAULT_SETTINGS = [
  ["leaderboard_visible", false],
  ["registration_open", true]
];

var MAX_LENGTHS = {
  name: 80,
  usn: 20,
  hackerrank_id: 50
};

var MIN_LENGTHS = {
  name: 2,
  usn: 5,
  hackerrank_id: 1
};

var VALID_CATEGORIES = {
  King: true,
  Queen: true
};

/**
 * Run once from the Apps Script editor to create required tabs and headers.
 * Safe to re-run: existing data rows are preserved.
 */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  ensureSheetWithHeaders_(ss, SHEET_SIGNUPS, SIGNUPS_HEADERS);

  for (var i = 0; i < ROUND_SHEETS.length; i += 1) {
    ensureSheetWithHeaders_(ss, ROUND_SHEETS[i], ROUND_HEADERS);
  }

  var settingsSheet = ensureSheetWithHeaders_(ss, SHEET_SETTINGS, SETTINGS_HEADERS);
  ensureDefaultSettings_(settingsSheet);

  Logger.log("Setup complete: Signups, R1, R2, R3, R4, and Settings are ready.");
}

/**
 * Handles registration POST requests with JSON sent as Content-Type: text/plain.
 * Returns JSON: { ok: boolean, message: string }
 */
function doPost(e) {
  var lock = LockService.getScriptLock();

  try {
    lock.waitLock(10000);
  } catch (lockErr) {
    return jsonResponse_({
      ok: false,
      message: "The server is busy. Please try again in a few seconds."
    });
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var settings = getSettings_(ss);

    if (!settings.registration_open) {
      return jsonResponse_({
        ok: false,
        message: "Registration is currently closed."
      });
    }

    if (!e || !e.postData || typeof e.postData.contents !== "string") {
      return jsonResponse_({
        ok: false,
        message: "Invalid request payload."
      });
    }

    var payload;
    try {
      payload = JSON.parse(e.postData.contents);
    } catch (parseErr) {
      return jsonResponse_({
        ok: false,
        message: "Could not parse registration data as JSON."
      });
    }

    if (!payload || typeof payload !== "object") {
      return jsonResponse_({
        ok: false,
        message: "Invalid registration data."
      });
    }

    var validated = validateSignupPayload_(payload);
    if (!validated.ok) {
      return jsonResponse_({
        ok: false,
        message: validated.message
      });
    }

    var data = validated.data;
    var signupsSheet = ss.getSheetByName(SHEET_SIGNUPS);
    if (!signupsSheet) {
      return jsonResponse_({
        ok: false,
        message: "Registration sheet is not configured. Please run setup()."
      });
    }

    var existingLastRow = signupsSheet.getLastRow();
    var normIncomingUsn = normalizeId_(data.usn);
    var normIncomingHr = normalizeId_(data.hackerrank_id);

    if (existingLastRow > 1) {
      var existingRows = signupsSheet
        .getRange(2, 1, existingLastRow - 1, SIGNUPS_HEADERS.length)
        .getValues();

      for (var r = 0; r < existingRows.length; r += 1) {
        var existingUsn = normalizeId_(existingRows[r][2]);
        var existingHr = normalizeId_(existingRows[r][5]);

        if (existingUsn && existingUsn === normIncomingUsn) {
          return jsonResponse_({
            ok: false,
            message: "This USN is already registered."
          });
        }

        if (existingHr && existingHr === normIncomingHr) {
          return jsonResponse_({
            ok: false,
            message: "This HackerRank ID is already registered."
          });
        }
      }
    }

    var timestamp = new Date().toISOString();
    var rowValues = [
      timestamp,
      preventFormulaInjection_(data.name),
      preventFormulaInjection_(data.usn),
      data.year,
      preventFormulaInjection_(data.category),
      preventFormulaInjection_(data.hackerrank_id)
    ];

    signupsSheet
      .getRange(existingLastRow + 1, 1, 1, SIGNUPS_HEADERS.length)
      .setValues([rowValues]);

    return jsonResponse_({
      ok: true,
      message: "Registration confirmed! See you at CodeCrown 2026."
    });
  } catch (err) {
    Logger.log("doPost error: " + (err && err.stack ? err.stack : String(err)));
    return jsonResponse_({
      ok: false,
      message: "An unexpected error occurred while saving your registration."
    });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Returns public leaderboard JSON.
 * When leaderboard_visible is FALSE: { visible: false } (no scores).
 * When TRUE: {
 *   visible: true,
 *   rows: [{ name, division, category, r1, r2, r3, r4, total, time }],
 *   unmatched: <number>
 * }
 * NEVER exposes USN, HackerRank ID, timestamps, or unmatched ID strings.
 */
function doGet() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var settings = getSettings_(ss);

    if (!settings.leaderboard_visible) {
      return jsonResponse_({ visible: false });
    }

    var signupsSheet = ss.getSheetByName(SHEET_SIGNUPS);
    var playersById = {};
    var playersList = [];

    if (signupsSheet && signupsSheet.getLastRow() > 1) {
      var signupRows = signupsSheet
        .getRange(2, 1, signupsSheet.getLastRow() - 1, SIGNUPS_HEADERS.length)
        .getValues();

      for (var i = 0; i < signupRows.length; i += 1) {
        var row = signupRows[i];
        var rawHrId = stripLeadingApostrophe_(String(row[5] || "")).trim();
        var normHrId = normalizeId_(rawHrId);
        if (!normHrId || playersById[normHrId]) continue;

        var yearNum = parseInt(row[3], 10);
        var division = yearNum === 3 || yearNum === 4 ? "Senior" : "Junior";

        var player = {
          name: stripLeadingApostrophe_(String(row[1] || "")).trim(),
          division: division,
          category: stripLeadingApostrophe_(String(row[4] || "")).trim(),
          r1: 0,
          r2: 0,
          r3: 0,
          r4: 0,
          total: 0,
          time: 0
        };

        playersById[normHrId] = player;
        playersList.push(player);
      }
    }

    var unmatchedCount = 0;
    var roundKeys = ["r1", "r2", "r3", "r4"];

    for (var s = 0; s < ROUND_SHEETS.length; s += 1) {
      var sheet = ss.getSheetByName(ROUND_SHEETS[s]);
      if (!sheet || sheet.getLastRow() <= 1) continue;

      var roundKey = roundKeys[s];
      var seenInRound = {};
      var roundRows = sheet
        .getRange(2, 1, sheet.getLastRow() - 1, ROUND_HEADERS.length)
        .getValues();

      for (var j = 0; j < roundRows.length; j += 1) {
        var rRow = roundRows[j];
        var rHrRaw = stripLeadingApostrophe_(String(rRow[0] || "")).trim();
        var rHrNorm = normalizeId_(rHrRaw);
        if (!rHrNorm) continue;

        // If an ID appears more than once in the same round, use the first row.
        if (seenInRound[rHrNorm]) continue;
        seenInRound[rHrNorm] = true;

        var targetPlayer = playersById[rHrNorm];
        if (!targetPlayer) {
          unmatchedCount += 1;
          continue;
        }

        var score = toNonNegativeNumber_(rRow[1]);
        var seconds = toNonNegativeNumber_(rRow[2]);

        targetPlayer[roundKey] = score;
        targetPlayer.total += score;
        targetPlayer.time += seconds;
      }
    }

    // Sort by total descending, then time ascending.
    playersList.sort(function (a, b) {
      if (b.total !== a.total) return b.total - a.total;
      return a.time - b.time;
    });

    return jsonResponse_({
      visible: true,
      rows: playersList,
      unmatched: unmatchedCount
    });
  } catch (err) {
    Logger.log("doGet error: " + (err && err.stack ? err.stack : String(err)));
    return jsonResponse_({
      visible: false
    });
  }
}

/**
 * Organiser helper: logs all HackerRank IDs present in R1..R4 that have no
 * matching entry in Signups. Run manually from the Apps Script editor.
 */
function checkUnmatched() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var signupsSheet = ss.getSheetByName(SHEET_SIGNUPS);
  var signupIds = {};

  if (signupsSheet && signupsSheet.getLastRow() > 1) {
    var signupRows = signupsSheet
      .getRange(2, 1, signupsSheet.getLastRow() - 1, SIGNUPS_HEADERS.length)
      .getValues();

    for (var i = 0; i < signupRows.length; i += 1) {
      var idNorm = normalizeId_(signupRows[i][5]);
      if (idNorm) signupIds[idNorm] = true;
    }
  }

  var unmatchedEntries = [];

  for (var s = 0; s < ROUND_SHEETS.length; s += 1) {
    var sheetName = ROUND_SHEETS[s];
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet || sheet.getLastRow() <= 1) continue;

    var seenInRound = {};
    var roundRows = sheet
      .getRange(2, 1, sheet.getLastRow() - 1, ROUND_HEADERS.length)
      .getValues();

    for (var j = 0; j < roundRows.length; j += 1) {
      var rawId = stripLeadingApostrophe_(String(roundRows[j][0] || "")).trim();
      var normId = normalizeId_(rawId);
      if (!normId) continue;

      if (seenInRound[normId]) {
        Logger.log(
          "Duplicate ignored: " + sheetName + " row " + (j + 2) + " (" + rawId + ")"
        );
        continue;
      }
      seenInRound[normId] = true;

      if (!signupIds[normId]) {
        unmatchedEntries.push(sheetName + " row " + (j + 2) + ": " + rawId);
      }
    }
  }

  if (unmatchedEntries.length === 0) {
    Logger.log("checkUnmatched: All round entries match a signup.");
  } else {
    Logger.log(
      "checkUnmatched: Found " + unmatchedEntries.length + " unmatched row(s):"
    );
    for (var k = 0; k < unmatchedEntries.length; k += 1) {
      Logger.log("  - " + unmatchedEntries[k]);
    }
  }
}

/* ==========================================================================
   Internal Helpers
   ========================================================================== */

function ensureSheetWithHeaders_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else {
    // Only write headers to row 1 if row 1 is blank.
    var firstRow = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
    var isBlank = true;
    for (var i = 0; i < firstRow.length; i += 1) {
      if (String(firstRow[i] || "").trim() !== "") {
        isBlank = false;
        break;
      }
    }
    if (isBlank) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    }
  }

  sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
  sheet.setFrozenRows(1);
  return sheet;
}

function ensureDefaultSettings_(sheet) {
  var lastRow = sheet.getLastRow();
  var existingKeys = {};

  if (lastRow > 1) {
    var rows = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
    for (var i = 0; i < rows.length; i += 1) {
      var key = String(rows[i][0] || "").trim().toLowerCase();
      if (key) existingKeys[key] = true;
    }
  }

  var rowsToAdd = [];
  for (var j = 0; j < DEFAULT_SETTINGS.length; j += 1) {
    var defKey = DEFAULT_SETTINGS[j][0].toLowerCase();
    if (!existingKeys[defKey]) {
      rowsToAdd.push(DEFAULT_SETTINGS[j]);
    }
  }

  if (rowsToAdd.length > 0) {
    sheet
      .getRange(lastRow + 1, 1, rowsToAdd.length, 2)
      .setValues(rowsToAdd);
  }
}

function getSettings_(ss) {
  var result = {
    leaderboard_visible: false,
    registration_open: true
  };

  var sheet = ss.getSheetByName(SHEET_SETTINGS);
  if (!sheet || sheet.getLastRow() <= 1) return result;

  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  for (var i = 0; i < rows.length; i += 1) {
    var key = String(rows[i][0] || "").trim().toLowerCase();
    var rawVal = rows[i][1];

    if (key === "leaderboard_visible") {
      result.leaderboard_visible = toBoolean_(rawVal);
    } else if (key === "registration_open") {
      result.registration_open = toBoolean_(rawVal);
    }
  }

  return result;
}

function validateSignupPayload_(payload) {
  var required = ["name", "usn", "year", "category", "hackerrank_id"];
  for (var i = 0; i < required.length; i += 1) {
    var field = required[i];
    if (
      payload[field] === undefined ||
      payload[field] === null ||
      String(payload[field]).trim() === ""
    ) {
      return { ok: false, message: "Missing required field: " + field + "." };
    }
  }

  var name = String(payload.name).trim();
  var usn = String(payload.usn).trim();
  var category = String(payload.category).trim();
  var hackerrankId = String(payload.hackerrank_id).trim();
  var rawYear = String(payload.year).trim();

  if (name.length < MIN_LENGTHS.name || name.length > MAX_LENGTHS.name) {
    return {
      ok: false,
      message: "Name must be between 2 and 80 characters."
    };
  }

  if (usn.length < MIN_LENGTHS.usn || usn.length > MAX_LENGTHS.usn) {
    return {
      ok: false,
      message: "USN must be between 5 and 20 characters."
    };
  }

  if (
    hackerrankId.length < MIN_LENGTHS.hackerrank_id ||
    hackerrankId.length > MAX_LENGTHS.hackerrank_id
  ) {
    return {
      ok: false,
      message: "HackerRank ID must be between 1 and 50 characters."
    };
  }

  if (!/^[1-4]$/.test(rawYear)) {
    return {
      ok: false,
      message: "Year must be a whole number from 1 to 4."
    };
  }

  if (!VALID_CATEGORIES[category]) {
    return {
      ok: false,
      message: "Category must be either King or Queen."
    };
  }

  return {
    ok: true,
    data: {
      name: name,
      usn: usn,
      year: parseInt(rawYear, 10),
      category: category,
      hackerrank_id: hackerrankId
    }
  };
}

function normalizeId_(value) {
  return stripLeadingApostrophe_(String(value || ""))
    .toLowerCase()
    .replace(/\s+/g, "");
}

function stripLeadingApostrophe_(value) {
  return value.charAt(0) === "'" ? value.slice(1) : value;
}

/**
 * Prevents spreadsheet formula injection (CSV/Sheet injection) by prefixing
 * values starting with =, +, -, @ (or tab/CR) with a single apostrophe.
 */
function preventFormulaInjection_(value) {
  var str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function toBoolean_(val) {
  if (val === true) return true;
  if (val === false) return false;
  return String(val || "").trim().toUpperCase() === "TRUE";
}

function toNonNegativeNumber_(val) {
  var num = Number(val);
  if (!isFinite(num) || isNaN(num) || num < 0) return 0;
  return num;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
