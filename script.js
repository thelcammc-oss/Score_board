const STORAGE_KEY = "vibranza_2026_points";
const HOUSE_NAMES = ["Yellow House", "Blue House", "Red House", "Green House"];
const $ = (id) => document.getElementById(id);

function getResults() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}
function saveResults(results) { localStorage.setItem(STORAGE_KEY, JSON.stringify(results)); }
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function totalFor(house, rows = getResults()) {
  return rows.filter(r => r.house === house).reduce((sum, r) => sum + Number(r.points || 0), 0);
}

// Animate a displayed number from zero to its real score.
function animateNumber(element, target) {
  if (!element) return;
  const value = Number(target) || 0;
  const duration = 900;
  const start = performance.now();
  const format = new Intl.NumberFormat();
  function frame(now) {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 4);
    element.textContent = format.format(Math.round(value * eased));
    if (progress < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
function runScoreAnimations(root = document) {
  root.querySelectorAll("[data-count]").forEach(element => {
    if (element.dataset.countStarted) return;
    element.dataset.countStarted = "true";
    animateNumber(element, element.dataset.count);
  });
}

// Bring dashboard sections into view gently as students scroll.
function setupScrollReveal() {
  const targets = document.querySelectorAll(".stats .stat, .house-card, .panel");
  if (!("IntersectionObserver" in window)) {
    targets.forEach(el => el.classList.add("is-visible"));
    return;
  }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        runScoreAnimations(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  targets.forEach(el => observer.observe(el));
}

function renderDashboard() {
  const rows = getResults();
  const total = rows.reduce((sum, row) => sum + Number(row.points || 0), 0);
  const stats = $("stats");
  if (stats) {
    stats.innerHTML = `<article class="stat"><span>Recorded Results</span><strong data-count="${rows.length}">0</strong></article><article class="stat"><span>Total Points Awarded</span><strong data-count="${total}">0</strong></article><article class="stat"><span>Houses</span><strong data-count="4">0</strong></article>`;
    runScoreAnimations(stats);
  }

  const houses = $("houses");
  if (houses) {
    houses.innerHTML = HOUSE_NAMES.map((house, index) => `<button class="house-card house-${index}" data-house="${house}" type="button"><span>${house}</span><strong><span data-count="${totalFor(house, rows)}">0</span> <small>pts</small></strong><em>View participants →</em></button>`).join("");
    houses.querySelectorAll("[data-house]").forEach(button => {
      button.addEventListener("click", () => {
        showHouse(button.dataset.house);
        button.classList.remove("is-selected");
        requestAnimationFrame(() => button.classList.add("is-selected"));
      });
    });
    runScoreAnimations(houses);
  }

  const recent = $("recentRows");
  if (recent) {
    recent.innerHTML = rows.slice().sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))
      .slice(0, 8)
      .map(row => `<tr><td>${esc(row.date || "—")}</td><td>${esc(row.event)}</td><td>${esc(row.house)}</td><td>${esc(row.participant)}</td><td>${esc(row.rank)}</td><td>${esc(row.points)}</td></tr>`)
      .join("") || '<tr><td colspan="6" class="muted">No results recorded yet.</td></tr>';
  }
  setupScrollReveal();
}

function showHouse(house) {
  const section = $("houseDetails");
  if (!section) return;
  const rows = getResults().filter(row => row.house === house);
  const people = {};
  rows.forEach(row => {
    const key = row.participant;
    if (!people[key]) people[key] = { name: key, regNo: row.regNo || "", points: 0, events: [] };
    people[key].points += Number(row.points || 0);
    people[key].events.push(row.event);
  });
  section.innerHTML = `<h2>${esc(house)} — Participant Points</h2><div class="table-wrap"><table><thead><tr><th>Participant</th><th>Register No.</th><th>Events</th><th>Total Points</th></tr></thead><tbody>${Object.values(people).map(person => `<tr><td>${esc(person.name)}</td><td>${esc(person.regNo || "—")}</td><td>${esc(person.events.join(", "))}</td><td><strong>${person.points}</strong></td></tr>`).join("") || '<tr><td colspan="4" class="muted">No participants recorded for this house.</td></tr>'}</tbody></table></div>`;
  section.classList.remove("house-details-updated");
  requestAnimationFrame(() => section.classList.add("house-details-updated"));
  section.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderAdmin() {
  const body = $("adminRows");
  if (!body) return;
  const rows = getResults().slice().sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  body.innerHTML = rows.map(row => `<tr><td>${esc(row.date || "—")}</td><td>${esc(row.event)}</td><td>${esc(row.house)}</td><td>${esc(row.participant)}</td><td>${esc(row.regNo || "—")}</td><td>${esc(row.rank)}</td><td>${esc(row.points)}</td><td><button class="btn tiny" data-edit="${row.id}" type="button">Edit</button> <button class="btn tiny danger" data-delete="${row.id}" type="button">Delete</button></td></tr>`).join("");
  $("emptyAdmin").textContent = rows.length ? "" : "No results added yet.";
  body.querySelectorAll("[data-edit]").forEach(button => button.addEventListener("click", () => editResult(button.dataset.edit)));
  body.querySelectorAll("[data-delete]").forEach(button => button.addEventListener("click", () => deleteResult(button.dataset.delete)));
}
function clearForm() {
  const form = $("resultForm");
  if (!form) return;
  form.reset();
  $("resultId").value = "";
  $("formTitle").textContent = "Add Result";
}
function editResult(id) {
  const row = getResults().find(item => item.id === id);
  if (!row) return;
  $("resultId").value = row.id;
  ["event", "house", "participant", "regNo", "rank", "points", "date", "remarks"].forEach(key => { $(key).value = row[key] ?? ""; });
  $("formTitle").textContent = "Edit Result";
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function deleteResult(id) {
  if (!confirm("Delete this result?")) return;
  saveResults(getResults().filter(row => row.id !== id));
  renderAll();
}
function renderAll() { renderDashboard(); renderAdmin(); }

document.addEventListener("DOMContentLoaded", () => {
  renderAll();
  const form = $("resultForm");
  if (form) form.addEventListener("submit", event => {
    event.preventDefault();
    const id = $("resultId").value;
    const item = {
      id: id || ((crypto.randomUUID && crypto.randomUUID()) || String(Date.now())),
      event: $("event").value.trim(), house: $("house").value,
      participant: $("participant").value.trim(), regNo: $("regNo").value.trim(),
      rank: $("rank").value, points: Number($("points").value), date: $("date").value,
      remarks: $("remarks").value.trim(), createdAt: new Date().toISOString()
    };
    const rows = getResults();
    const index = rows.findIndex(row => row.id === id);
    if (index >= 0) { item.createdAt = rows[index].createdAt; rows[index] = item; }
    else rows.push(item);
    saveResults(rows);
    clearForm();
    renderAll();
  });
  $("cancelEdit")?.addEventListener("click", clearForm);
  $("exportCsv")?.addEventListener("click", () => {
    const rows = getResults();
    const fields = ["date", "event", "house", "participant", "regNo", "rank", "points", "remarks"];
    const csv = [fields.join(","), ...rows.map(row => fields.map(key => '"' + String(row[key] ?? "").replace(/"/g, '""') + '"').join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "vibranza-house-points.csv";
    link.click();
    URL.revokeObjectURL(url);
  });
});
