/**
 * classify.js
 * -----------------------------------------------------------------------
 * The heart of Task 1 — "Data Redundancy Removal System".
 *
 * Given a new incoming record and the set of records already accepted
 * into the cloud database, this module:
 *   1. Validates the new record against every existing record.
 *   2. Classifies it as one of: DUPLICATE, REDUNDANT, FALSE_POSITIVE, UNIQUE.
 *   3. Decides whether it should be appended (ACCEPT) or blocked (REJECT).
 *
 * Classification definitions
 * ---------------------------------------------------------------------
 * DUPLICATE       Same identity (email or phone matches exactly, or every
 *                 field matches) as a record that already exists.
 *                 -> REJECTED. Nothing is stored.
 *
 * REDUNDANT       Different identity, but the descriptive content is so
 *                 similar to an existing record that keeping both would
 *                 waste storage / mislead reporting.
 *                 -> REJECTED.
 *
 * FALSE_POSITIVE  Looked suspicious at first pass (shares a category,
 *                 some overlapping words) but on closer inspection the
 *                 identity fields are distinct and similarity is only
 *                 moderate — it is a legitimately unique record that a
 *                 naive "similar text = duplicate" check would have
 *                 wrongly flagged.
 *                 -> ACCEPTED (flagged for visibility, not blocked).
 *
 * UNIQUE          Low similarity to anything on file.
 *                 -> ACCEPTED.
 * -----------------------------------------------------------------------
 */

const { normalize, blendedSimilarity } = require("./similarity");

// Tunable thresholds — kept in one place for easy tuning/auditing.
const THRESHOLDS = {
  REDUNDANT: 0.85, // >= this blended content similarity -> REDUNDANT
  FALSE_POSITIVE: 0.5, // >= this (but < REDUNDANT) -> FALSE_POSITIVE
};

function identityFields(entry) {
  return {
    email: normalize(entry.email),
    phone: normalize(entry.phone),
  };
}

function contentSignature(entry) {
  // Fields that describe *what* the record is about, as opposed to *who* it
  // identifies. Used for fuzzy content-similarity comparisons.
  return [entry.name, entry.category, entry.notes].filter(Boolean).join(" | ");
}

/**
 * Validate + classify a single incoming record against the existing DB.
 * Returns a decision object; does not mutate anything.
 */
function classifyEntry(newEntry, existingEntries) {
  const newIdentity = identityFields(newEntry);
  const newSignature = contentSignature(newEntry);

  let best = { score: 0, entry: null };

  for (const existing of existingEntries) {
    const existingIdentity = identityFields(existing);

    // --- 1. Exact identity match -> DUPLICATE, short-circuit -------------
    const emailMatches =
      newIdentity.email && newIdentity.email === existingIdentity.email;
    const phoneMatches =
      newIdentity.phone && newIdentity.phone === existingIdentity.phone;

    if (emailMatches || phoneMatches) {
      return {
        classification: "DUPLICATE",
        action: "REJECT",
        score: 1,
        reason: emailMatches
          ? "Email already exists in the database."
          : "Phone number already exists in the database.",
        matchedEntryId: existing.id,
      };
    }

    // --- 2. Track best fuzzy content match for later comparison ----------
    const score = blendedSimilarity(newSignature, contentSignature(existing));
    if (score > best.score) {
      best = { score, entry: existing };
    }
  }

  // --- 3. Classify based on best fuzzy match found ------------------------
  if (best.entry && best.score >= THRESHOLDS.REDUNDANT) {
    return {
      classification: "REDUNDANT",
      action: "REJECT",
      score: Number(best.score.toFixed(3)),
      reason: `Content is ${Math.round(
        best.score * 100
      )}% similar to an existing record with a different identity — treated as redundant, not stored.`,
      matchedEntryId: best.entry.id,
    };
  }

  if (best.entry && best.score >= THRESHOLDS.FALSE_POSITIVE) {
    return {
      classification: "FALSE_POSITIVE",
      action: "ACCEPT",
      score: Number(best.score.toFixed(3)),
      reason: `Shares some wording/category with an existing record (${Math.round(
        best.score * 100
      )}% similar) but has a distinct identity — flagged as a false positive and accepted as unique.`,
      matchedEntryId: best.entry.id,
    };
  }

  return {
    classification: "UNIQUE",
    action: "ACCEPT",
    score: best.entry ? Number(best.score.toFixed(3)) : 0,
    reason: "No meaningful overlap found with existing records.",
    matchedEntryId: best.entry ? best.entry.id : null,
  };
}

module.exports = { classifyEntry, THRESHOLDS };
