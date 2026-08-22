/**
 * similarity.js
 * -----------------------------------------------------------------------
 * Pure string-similarity utilities used by the redundancy classifier.
 * No external dependencies — implemented from scratch so the whole
 * system runs with zero third-party ML/NLP packages (Task 1 requirement:
 * lightweight, efficient, cloud-deployable).
 * -----------------------------------------------------------------------
 */

/** Normalize a raw field for comparison: trim, lowercase, collapse spaces. */
function normalize(str) {
  return String(str || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^\w\s@.+-]/g, "");
}

/** Classic Levenshtein edit distance between two strings. */
function levenshteinDistance(a, b) {
  const s = a || "";
  const t = b || "";
  const m = s.length;
  const n = t.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prevRow = new Array(n + 1);
  let currRow = new Array(n + 1);
  for (let j = 0; j <= n; j++) prevRow[j] = j;

  for (let i = 1; i <= m; i++) {
    currRow[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      currRow[j] = Math.min(
        prevRow[j] + 1, // deletion
        currRow[j - 1] + 1, // insertion
        prevRow[j - 1] + cost // substitution
      );
    }
    [prevRow, currRow] = [currRow, prevRow];
  }
  return prevRow[n];
}

/** Similarity ratio in [0, 1], 1 meaning identical strings. */
function similarityRatio(a, b) {
  const s = normalize(a);
  const t = normalize(b);
  const maxLen = Math.max(s.length, t.length);
  if (maxLen === 0) return 1; // both empty -> treat as identical (no signal)
  const dist = levenshteinDistance(s, t);
  return 1 - dist / maxLen;
}

/** Jaccard similarity over word tokens — catches reordered/word-level dupes. */
function tokenJaccard(a, b) {
  const toSet = (str) =>
    new Set(normalize(str).split(" ").filter(Boolean));
  const setA = toSet(a);
  const setB = toSet(b);
  if (setA.size === 0 && setB.size === 0) return 1;
  let intersection = 0;
  for (const tok of setA) if (setB.has(tok)) intersection++;
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 1 : intersection / union;
}

/** Blended similarity: edit-distance ratio + token overlap, averaged. */
function blendedSimilarity(a, b) {
  return (similarityRatio(a, b) + tokenJaccard(a, b)) / 2;
}

module.exports = {
  normalize,
  levenshteinDistance,
  similarityRatio,
  tokenJaccard,
  blendedSimilarity,
};
