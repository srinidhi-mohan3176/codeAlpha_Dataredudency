/**
 * db.js
 * -----------------------------------------------------------------------
 * Minimal file-backed "database" so the whole project runs with zero
 * external services (no MongoDB/AWS credentials needed to demo it).
 *
 * This is a stand-in for a real cloud database (e.g. DynamoDB, MongoDB
 * Atlas, Cloud Firestore). Swapping storeGet/storeSave for real driver
 * calls is a drop-in replacement — everything above this layer
 * (server.js, classify.js) is storage-agnostic.
 * -----------------------------------------------------------------------
 */

const fs = require("fs");
const path = require("path");

const DB_FILE = path.join(__dirname, "..", "data", "db.json");

function ensureFile() {
  const dir = path.dirname(DB_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(
      DB_FILE,
      JSON.stringify({ entries: [], log: [], nextId: 1 }, null, 2)
    );
  }
}

function readState() {
  ensureFile();
  const raw = fs.readFileSync(DB_FILE, "utf-8");
  try {
    return JSON.parse(raw);
  } catch {
    return { entries: [], log: [], nextId: 1 };
  }
}

function writeState(state) {
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2));
}

function getEntries() {
  return readState().entries;
}

function getLog() {
  return readState().log;
}

function appendEntry(entry) {
  const state = readState();
  const record = { ...entry, id: state.nextId };
  state.entries.push(record);
  state.nextId += 1;
  writeState(state);
  return record;
}

function appendLogRecord(logRecord) {
  const state = readState();
  state.log.unshift(logRecord); // most recent first
  state.log = state.log.slice(0, 500); // cap log size
  writeState(state);
  return logRecord;
}

function resetAll() {
  writeState({ entries: [], log: [], nextId: 1 });
}

module.exports = {
  getEntries,
  getLog,
  appendEntry,
  appendLogRecord,
  resetAll,
};
