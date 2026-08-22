/**
 * server.js
 * -----------------------------------------------------------------------
 * CodeAlpha Cloud Computing Internship — Task 1
 * "Data Redundancy Removal System"
 *
 * REST API:
 *   GET    /api/entries        -> list all accepted (unique/verified) entries
 *   GET    /api/log            -> list every validation attempt (accepted + rejected)
 *   GET    /api/stats          -> aggregate counters for the dashboard
 *   POST   /api/entries        -> validate + classify + (maybe) append a new entry
 *   DELETE /api/entries/:id    -> remove an entry from the database
 *   POST   /api/reset          -> wipe the database (demo/testing convenience)
 * -----------------------------------------------------------------------
 */

const express = require("express");
const cors = require("cors");
const path = require("path");

const db = require("./utils/db");
const { classifyEntry, THRESHOLDS } = require("./utils/classify");

const app = express();
const PORT = process.env.PORT || 5050;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ---------------------------------------------------------------------
// GET /api/entries
// ---------------------------------------------------------------------
app.get("/api/entries", (req, res) => {
  res.json({ entries: db.getEntries() });
});

// ---------------------------------------------------------------------
// GET /api/log
// ---------------------------------------------------------------------
app.get("/api/log", (req, res) => {
  res.json({ log: db.getLog() });
});

// ---------------------------------------------------------------------
// GET /api/stats
// ---------------------------------------------------------------------
app.get("/api/stats", (req, res) => {
  const log = db.getLog();
  const stats = {
    totalAttempts: log.length,
    accepted: log.filter((l) => l.action === "ACCEPT").length,
    rejected: log.filter((l) => l.action === "REJECT").length,
    unique: log.filter((l) => l.classification === "UNIQUE").length,
    falsePositive: log.filter((l) => l.classification === "FALSE_POSITIVE")
      .length,
    redundant: log.filter((l) => l.classification === "REDUNDANT").length,
    duplicate: log.filter((l) => l.classification === "DUPLICATE").length,
    storedEntries: db.getEntries().length,
    thresholds: THRESHOLDS,
  };
  res.json(stats);
});

// ---------------------------------------------------------------------
// POST /api/entries
// Validates the incoming record against the whole existing dataset,
// classifies it, and appends it ONLY if it's UNIQUE or a FALSE_POSITIVE.
// ---------------------------------------------------------------------
app.post("/api/entries", (req, res) => {
  const { name, email, phone, category, notes } = req.body || {};

  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: "Field 'name' is required." });
  }

  const candidate = {
    name: String(name).trim(),
    email: email ? String(email).trim() : "",
    phone: phone ? String(phone).trim() : "",
    category: category ? String(category).trim() : "Uncategorized",
    notes: notes ? String(notes).trim() : "",
  };

  const existing = db.getEntries();
  const decision = classifyEntry(candidate, existing);

  const logRecord = {
    id: `log_${Date.now()}_${Math.round(Math.random() * 1000)}`,
    submittedEntry: candidate,
    ...decision,
    timestamp: new Date().toISOString(),
  };

  let storedEntry = null;
  if (decision.action === "ACCEPT") {
    storedEntry = db.appendEntry({
      ...candidate,
      classification: decision.classification,
      createdAt: logRecord.timestamp,
    });
    logRecord.storedEntryId = storedEntry.id;
  }

  db.appendLogRecord(logRecord);

  res.status(decision.action === "ACCEPT" ? 201 : 200).json({
    decision,
    storedEntry,
  });
});

// ---------------------------------------------------------------------
// DELETE /api/entries/:id
// ---------------------------------------------------------------------
app.delete("/api/entries/:id", (req, res) => {
  const id = Number(req.params.id);
  const state = db.getEntries();
  const exists = state.some((e) => e.id === id);
  if (!exists) return res.status(404).json({ error: "Entry not found." });

  const remaining = state.filter((e) => e.id !== id);
  // Rewrite via db module's internals: simplest is resetAll + replay,
  // but for a lightweight demo DB we expose a direct overwrite instead.
  require("fs").writeFileSync(
    path.join(__dirname, "data", "db.json"),
    JSON.stringify(
      {
        entries: remaining,
        log: db.getLog(),
        nextId: Math.max(0, ...remaining.map((e) => e.id)) + 1,
      },
      null,
      2
    )
  );
  res.json({ success: true });
});

// ---------------------------------------------------------------------
// POST /api/reset
// ---------------------------------------------------------------------
app.post("/api/reset", (req, res) => {
  db.resetAll();
  res.json({ success: true });
});

app.listen(PORT, () => {
  console.log(`Data Redundancy Removal System API running on port ${PORT}`);
  console.log(`Open http://localhost:${PORT} in your browser`);
});
