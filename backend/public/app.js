const API = "/api";

const form = document.getElementById("entry-form");
const submitBtn = document.getElementById("submit-btn");
const sampleBtn = document.getElementById("sample-btn");
const resetBtn = document.getElementById("reset-btn");

const pipelineFill = document.getElementById("pipeline-fill");
const pipelineDot = document.getElementById("pipeline-dot");
const pnodes = document.querySelectorAll(".pnode");

const verdictEmpty = document.getElementById("verdict-empty");
const verdictBody = document.getElementById("verdict-body");
const verdictBadge = document.getElementById("verdict-badge");
const verdictReason = document.getElementById("verdict-reason");
const gaugeArc = document.getElementById("gauge-arc");
const gaugePct = document.getElementById("gauge-pct");

const recordsBody = document.getElementById("records-body");
const logBody = document.getElementById("log-body");

const metricStored = document.getElementById("metric-stored");
const metricRejected = document.getElementById("metric-rejected");
const metricTotal = document.getElementById("metric-total");
const thresholdNote = document.getElementById("threshold-note");

const GAUGE_CIRCUMFERENCE = 327;

const STATUS_LABEL = {
  UNIQUE: "Unique",
  FALSE_POSITIVE: "False positive",
  REDUNDANT: "Redundant",
  DUPLICATE: "Duplicate",
};

const SAMPLES = [
  { name: "Ariadne Costa", email: "ariadne.costa@example.com", phone: "+91 90000 11111", category: "Customer", notes: "Signed up via the Kumbakonam campus fair booth." },
  { name: "Ariadne Costa", email: "ariadne.costa@example.com", phone: "+91 90000 11111", category: "Customer", notes: "Exact duplicate to test identity matching." },
  { name: "Ari Costa", email: "ari.c@example.com", phone: "+91 90000 22222", category: "Customer", notes: "Signed up at the Kumbakonam campus recruitment fair." },
  { name: "Devan Iyer", email: "devan.iyer@example.com", phone: "+91 90000 33333", category: "Sensor Log", notes: "Temperature sensor batch #4 flagged high variance overnight." },
];
let sampleIndex = 0;

// ---------------------------------------------------------------- tabs
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("tab-records").classList.toggle("hidden", btn.dataset.tab !== "records");
    document.getElementById("tab-log").classList.toggle("hidden", btn.dataset.tab !== "log");
  });
});

// ---------------------------------------------------------------- sample loader
sampleBtn.addEventListener("click", () => {
  const s = SAMPLES[sampleIndex % SAMPLES.length];
  sampleIndex++;
  document.getElementById("f-name").value = s.name;
  document.getElementById("f-email").value = s.email;
  document.getElementById("f-phone").value = s.phone;
  document.getElementById("f-category").value = s.category;
  document.getElementById("f-notes").value = s.notes;
});

// ---------------------------------------------------------------- reset
resetBtn.addEventListener("click", async () => {
  if (!confirm("This clears every stored record and log entry. Continue?")) return;
  await fetch(`${API}/reset`, { method: "POST" });
  await refreshAll();
});

// ---------------------------------------------------------------- pipeline animation
function resetPipeline() {
  pipelineFill.style.width = "0%";
  pipelineDot.style.left = "0%";
  pnodes.forEach((n) => n.classList.remove("active"));
}

function runPipelineAnimation() {
  return new Promise((resolve) => {
    resetPipeline();
    const stops = [16, 50, 83, 100];
    let i = 0;
    const step = () => {
      if (i >= stops.length) return resolve();
      pipelineFill.style.width = stops[i] + "%";
      pipelineDot.style.left = stops[i] + "%";
      pnodes[i].classList.add("active");
      i++;
      setTimeout(step, 260);
    };
    step();
  });
}

// ---------------------------------------------------------------- verdict card
function showVerdict(decision) {
  verdictEmpty.classList.add("hidden");
  verdictBody.classList.remove("hidden");

  verdictBadge.textContent = STATUS_LABEL[decision.classification] || decision.classification;
  verdictBadge.className = "verdict-badge status-" + decision.classification;
  verdictReason.textContent = decision.reason;

  const pct = Math.round((decision.score || 0) * 100);
  gaugePct.textContent = pct + "%";
  const offset = GAUGE_CIRCUMFERENCE - (GAUGE_CIRCUMFERENCE * pct) / 100;
  gaugeArc.style.strokeDashoffset = offset;

  const colorMap = {
    UNIQUE: "var(--teal)",
    FALSE_POSITIVE: "var(--amber)",
    REDUNDANT: "var(--violet)",
    DUPLICATE: "var(--red)",
  };
  gaugeArc.style.stroke = colorMap[decision.classification] || "var(--teal)";
}

// ---------------------------------------------------------------- form submit
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  submitBtn.disabled = true;
  submitBtn.textContent = "Validating...";

  const payload = {
    name: document.getElementById("f-name").value,
    email: document.getElementById("f-email").value,
    phone: document.getElementById("f-phone").value,
    category: document.getElementById("f-category").value,
    notes: document.getElementById("f-notes").value,
  };

  const [res] = await Promise.all([
    fetch(`${API}/entries`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
    runPipelineAnimation(),
  ]);

  const data = await res.json();
  submitBtn.disabled = false;
  submitBtn.textContent = "Validate & submit";

  if (data.decision) {
    showVerdict(data.decision);
    if (data.decision.action === "ACCEPT") form.reset();
  }

  await refreshAll();
});

// ---------------------------------------------------------------- render tables
function escapeHtml(str) {
  return String(str || "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function renderRecords(entries) {
  if (!entries.length) {
    recordsBody.innerHTML = `<tr><td colspan="7" class="empty-row">No records stored yet — the database is clean.</td></tr>`;
    return;
  }
  recordsBody.innerHTML = entries
    .slice()
    .reverse()
    .map((e) => `
      <tr>
        <td class="mono">#${e.id}</td>
        <td>${escapeHtml(e.name)}</td>
        <td>${escapeHtml(e.category)}</td>
        <td class="mono">${escapeHtml(e.email || e.phone || "—")}</td>
        <td>${escapeHtml(e.notes).slice(0, 60) || "—"}</td>
        <td><span class="pill status-${e.classification}">${STATUS_LABEL[e.classification] || e.classification}</span></td>
        <td><button class="del-btn" data-id="${e.id}">remove</button></td>
      </tr>
    `)
    .join("");

  recordsBody.querySelectorAll(".del-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await fetch(`${API}/entries/${btn.dataset.id}`, { method: "DELETE" });
      await refreshAll();
    });
  });
}

function renderLog(log) {
  if (!log.length) {
    logBody.innerHTML = `<tr><td colspan="6" class="empty-row">No validation attempts yet.</td></tr>`;
    return;
  }
  logBody.innerHTML = log
    .map((l) => `
      <tr>
        <td class="mono">${new Date(l.timestamp).toLocaleTimeString()}</td>
        <td>${escapeHtml(l.submittedEntry.name)}</td>
        <td><span class="pill status-${l.classification}">${STATUS_LABEL[l.classification] || l.classification}</span></td>
        <td class="mono">${Math.round((l.score || 0) * 100)}%</td>
        <td class="mono">${l.action}</td>
        <td>${escapeHtml(l.reason)}</td>
      </tr>
    `)
    .join("");
}

function renderStats(stats) {
  metricStored.textContent = stats.storedEntries;
  metricRejected.textContent = stats.rejected;
  metricTotal.textContent = stats.totalAttempts;
  thresholdNote.textContent = `redundant ≥ ${Math.round(stats.thresholds.REDUNDANT * 100)}% · false-positive ≥ ${Math.round(stats.thresholds.FALSE_POSITIVE * 100)}%`;
}

// ---------------------------------------------------------------- refresh
async function refreshAll() {
  const [entriesRes, logRes, statsRes] = await Promise.all([
    fetch(`${API}/entries`),
    fetch(`${API}/log`),
    fetch(`${API}/stats`),
  ]);
  const { entries } = await entriesRes.json();
  const { log } = await logRes.json();
  const stats = await statsRes.json();

  renderRecords(entries);
  renderLog(log);
  renderStats(stats);
}

refreshAll();
