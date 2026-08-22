<<<<<<< HEAD
# Data Redundancy Removal System

**CodeAlpha — Cloud Computing Internship — Task 1**

A full-stack system that identifies and classifies incoming data as
**redundant**, a **false positive**, a **duplicate**, or genuinely
**unique**, and only ever appends the verified, unique records to the
database — exactly as the task brief specifies.

Live UI: a dashboard called **Signal Room**, built with Node.js/Express
on the backend and a plain HTML/CSS/JS frontend (no build step needed).

---

## How each requirement is met

| Task requirement | Where it's implemented |
|---|---|
| Design a system that identifies and classifies data as redundant or false positive | `backend/utils/classify.js` — `classifyEntry()` returns one of `UNIQUE / FALSE_POSITIVE / REDUNDANT / DUPLICATE` |
| Implement a validation mechanism to check new data against existing data | Every submission is compared against **every** existing record before it's accepted (`POST /api/entries` → `classifyEntry(candidate, existing)`) |
| Prevent duplicate data from being added into the cloud database | Exact identity matches (same email or phone) and near-identical content are **rejected** (`action: "REJECT"`) and never written to storage |
| Append only unique and verified data entries to the database | `server.js` only calls `db.appendEntry()` when `decision.action === "ACCEPT"` |
| Ensure database accuracy and efficiency | O(1) identity checks via normalized email/phone comparison before any fuzzy scoring; lightweight Levenshtein + token-overlap similarity with no external ML dependency; full audit log kept separately from the clean record store |

## Classification logic

1. **Identity check (exact):** if the new record's email or phone
   exactly matches an existing record → **DUPLICATE**, rejected
   immediately.
2. **Content similarity (fuzzy):** the new record's name + category +
   notes are compared against every existing record using a blend of
   Levenshtein edit-distance ratio and word-level (Jaccard) overlap.
   - similarity ≥ **85%** → **REDUNDANT** (too similar to be worth
     storing separately) → rejected.
   - similarity ≥ **50%** → **FALSE_POSITIVE** (shares wording but has
     a distinct identity — a naive checker would wrongly flag it, this
     one lets it through) → accepted.
   - below that → **UNIQUE** → accepted.

Thresholds live in one place (`THRESHOLDS` in `classify.js`) so they're
easy to tune and audit.

## Project structure

```
data-redundancy-system/
└── backend/
    ├── server.js              # Express API + static file server
    ├── package.json
    ├── utils/
    │   ├── similarity.js       # Levenshtein + Jaccard string similarity
    │   ├── classify.js         # Core redundancy classification engine
    │   └── db.js               # JSON-file "cloud database" (swap for Mongo/DynamoDB in production)
    ├── data/db.json            # Created automatically on first run
    └── public/                 # Frontend (served statically by Express)
        ├── index.html
        ├── style.css
        └── app.js
```

## Running it

```bash
cd backend
npm install
npm start
```

Then open **http://localhost:5050**.

- Fill in the form and click **Validate & submit** — the pipeline
  visualization walks the record through Normalize → Match → Classify
  → Decision, then the verdict card shows the classification, the
  similarity score, and why the decision was made.
- **Load sample** cycles through four pre-built examples that trigger
  each of the four classifications (try submitting them in order to
  see a duplicate, a redundant record, and a false positive get
  handled differently).
- The **Stored records** tab shows only what actually made it into the
  database. The **Validation log** tab shows every attempt, accepted
  or not — useful for demonstrating the validation mechanism to a
  reviewer.
- **Reset DB** wipes both for a clean demo run.

## REST API

| Method | Route | Purpose |
|---|---|---|
| `POST` | `/api/entries` | Validate + classify + (maybe) store a new record |
| `GET` | `/api/entries` | List stored (accepted) records |
| `DELETE` | `/api/entries/:id` | Remove a stored record |
| `GET` | `/api/log` | Full validation history (accepted + rejected) |
| `GET` | `/api/stats` | Aggregate counts for the dashboard |
| `POST` | `/api/reset` | Clear the database (demo convenience) |

## Taking this to a real cloud deployment

`backend/utils/db.js` is intentionally the only file that touches
storage. For a production cloud deployment, swap its four functions
(`getEntries`, `appendEntry`, `getLog`, `appendLogRecord`) for calls to
a managed database — MongoDB Atlas, AWS DynamoDB, or Google Cloud
Firestore — and deploy `server.js` behind any Node hosting (AWS
Elastic Beanstalk / EC2, Azure App Service, or Google Cloud Run). No
other file needs to change, since `classify.js` only ever receives and
returns plain JS objects.
=======
# codeAlpha_Dataredudency
>>>>>>> 134225e03433c6de853d765d2177c1a2a67bf476
