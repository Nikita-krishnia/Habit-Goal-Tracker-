// js/app.js
// Simple, beginner-friendly JavaScript for Habit & Goal Tracker
// Features: add / edit / delete habits, mark done for today, current & best streaks,
// sorting, daily quote, dark mode, and saving to localStorage.
// Read the comments to understand each part.

/* ---------------------- Helpers ---------------------- */

// Return today's date as "YYYY-MM-DD"
function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

// Create a simple unique id for a habit
function uid() {
  return Date.now().toString(36) + Math.floor(Math.random() * 10000).toString(36);
}

// Escape text to avoid HTML injection when inserting into page
function escapeHtml(text) {
  if (!text) return "";
  return text.replace(/[&<>"']/g, function (m) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
  });
}

/* ---------------------- Storage ---------------------- */

const STORAGE_KEY = "habits_v1";

// Read habits from localStorage or return empty array
function loadHabits() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveHabits(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

/* ---------------------- DOM Elements ---------------------- */

const form = document.getElementById("addForm");
const input = document.getElementById("habitInput");
const notesInput = document.getElementById("habitNotes");
const grid = document.getElementById("grid");
const clearAllBtn = document.getElementById("clearAll");
const sortSelect = document.getElementById("sortHabits");
const themeToggle = document.getElementById("themeToggle");
const dailyQuoteEl = document.getElementById("dailyQuote");

/* ---------------------- App State ---------------------- */

let habits = loadHabits(); // array of habit objects

/* Habit object shape:
{
  id: "abc123",
  title: "Reading",
  notes: "20 min",
  created: "2025-11-30",
  completions: ["2025-11-29","2025-11-30"]  // dates when user marked done
}
*/

/* ---------------------- Quotes (one per day) ---------------------- */

const quotes = [
  "Small steps every day lead to big change.",
  "Consistency beats intensity — do a little every day.",
  "Be better than you were yesterday.",
  "Good habits are the compound interest of self-improvement.",
  "Progress, not perfection.",
  "Start where you are. Use what you have. Do what you can.",
  "You don't have to be great to start, but you have to start to be great.",
  "Action is the foundational key to all success.",
  "The secret of your future is hidden in your daily routine.",
  "If you get tired, learn to rest — not to quit."
];

function setDailyQuote() {
  const d = todayISO();
  // simple hash: sum of char codes of date string
  let sum = 0;
  for (let i = 0; i < d.length; i++) sum += d.charCodeAt(i);
  dailyQuoteEl.textContent = quotes[sum % quotes.length];
}

/* ---------------------- Streak Calculations ---------------------- */

// Compute current consecutive streak ending today
function computeCurrentStreak(completions) {
  if (!completions || completions.length === 0) return 0;
  // Convert to a set for quick lookup
  const set = {};
  completions.forEach(d => set[d] = true);

  let count = 0;
  let date = new Date(); // start from today
  while (true) {
    const iso = date.toISOString().slice(0, 10);
    if (set[iso]) {
      count++;
      date.setDate(date.getDate() - 1); // go to previous day
    } else break;
  }
  return count;
}

// Compute best (longest) consecutive streak in history
function computeBestStreak(completions) {
  if (!completions || completions.length === 0) return 0;
  // make a sorted list of unique dates (ascending)
  const unique = Array.from(new Set(completions)).sort();
  let best = 1;
  let run = 1;
  for (let i = 1; i < unique.length; i++) {
    const prev = new Date(unique[i - 1]);
    const cur = new Date(unique[i]);
    const diffDays = Math.round((cur - prev) / 86400000);
    if (diffDays === 1) {
      run++;
    } else {
      if (run > best) best = run;
      run = 1;
    }
  }
  if (run > best) best = run;
  return best || 0;
}

/* ---------------------- Render UI ---------------------- */

// Clear grid and draw all habit cards according to current sort
function render() {
  // choose sort
  const sortBy = sortSelect ? sortSelect.value : "newest";
  let list = habits.slice(); // shallow copy

  if (sortBy === "newest") {
    list.sort((a,b) => b.created.localeCompare(a.created));
  } else if (sortBy === "oldest") {
    list.sort((a,b) => a.created.localeCompare(b.created));
  } else if (sortBy === "streak") {
    list.sort((a,b) => computeCurrentStreak(b.completions) - computeCurrentStreak(a.completions));
  } else if (sortBy === "name") {
    list.sort((a,b) => a.title.localeCompare(b.title));
  }

  grid.innerHTML = "";

  if (list.length === 0) {
    const empty = document.createElement("div");
    empty.className = "muted";
    empty.textContent = "No habits yet — add one to begin!";
    grid.appendChild(empty);
    return;
  }

  list.forEach(h => {
    const card = document.createElement("div");
    card.className = "habit card";

    // Header area with title and created date
    const head = document.createElement("div");
    head.className = "habit-head";
    const title = document.createElement("div");
    title.innerHTML = `<div class="title">${escapeHtml(h.title)}</div><div class="muted">Created: ${h.created}</div>`;
    head.appendChild(title);

    // Right side: current & best streak + Edit button
    const right = document.createElement("div");
    right.style.display = "flex";
    right.style.gap = "8px";
    right.style.alignItems = "center";

    const current = computeCurrentStreak(h.completions || []);
    const best = computeBestStreak(h.completions || []);

    const streakDiv = document.createElement("div");
    streakDiv.innerHTML = `<div class="small muted">Current: <strong>${current}</strong></div><div class="small muted">Best: <strong>${best}</strong></div>`;
    right.appendChild(streakDiv);

    const editBtn = document.createElement("button");
    editBtn.className = "small";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => editHabit(h.id));
    right.appendChild(editBtn);

    head.appendChild(right);
    card.appendChild(head);

    // Notes
    if (h.notes) {
      const notes = document.createElement("div");
      notes.className = "muted small";
      notes.style.margin = "0.5rem 0";
      notes.textContent = h.notes;
      card.appendChild(notes);
    }

    // Controls row: Done toggle and Delete
    const row = document.createElement("div");
    row.style.display = "flex";
    row.style.gap = "0.6rem";
    row.style.alignItems = "center";
    row.style.marginTop = "0.6rem";

    const doneBtn = document.createElement("button");
    doneBtn.className = "done-btn small";
    const doneToday = (h.completions || []).indexOf(todayISO()) !== -1;
    if (doneToday) {
      doneBtn.textContent = "Done today ✓";
      doneBtn.classList.add("done");
    } else {
      doneBtn.textContent = "Mark Done";
    }
    doneBtn.addEventListener("click", () => toggleDone(h.id));
    row.appendChild(doneBtn);

    // Show text streak again (optional)
    const streakText = document.createElement("div");
    streakText.className = "small muted";
    streakText.style.marginLeft = "8px";
    streakText.textContent = `Streak: ${current} • Best: ${best}`;
    row.appendChild(streakText);

    // Delete button on the right
    const del = document.createElement("button");
    del.className = "small";
    del.textContent = "Delete";
    del.style.marginLeft = "auto";
    del.addEventListener("click", () => {
      if (confirm("Delete this habit?")) {
        habits = habits.filter(x => x.id !== h.id);
        saveHabits(habits);
        render();
      }
    });
    row.appendChild(del);

    card.appendChild(row);
    grid.appendChild(card);
  });
}

/* ---------------------- Actions ---------------------- */

// Toggle today's completion for a habit (add or remove today's date)
function toggleDone(id) {
  const h = habits.find(x => x.id === id);
  if (!h) return;
  if (!h.completions) h.completions = [];

  const idx = h.completions.indexOf(todayISO());
  if (idx === -1) {
    // mark done: add today's date
    h.completions.push(todayISO());
  } else {
    // unmark: remove today's date
    h.completions.splice(idx, 1);
  }
  // keep completions sorted and unique
  h.completions = Array.from(new Set(h.completions)).sort();
  saveHabits(habits);
  render();
}

// Edit habit using simple prompts (easy for beginners)
function editHabit(id) {
  const h = habits.find(x => x.id === id);
  if (!h) return;
  const newTitle = prompt("Edit habit name:", h.title);
  if (newTitle === null) return; // cancelled
  const newNotes = prompt("Edit notes (optional):", h.notes || "");
  if (newTitle.trim() === "") {
    alert("Habit name cannot be empty.");
    return;
  }
  h.title = newTitle.trim();
  h.notes = newNotes ? newNotes.trim() : "";
  saveHabits(habits);
  render();
}

/* ---------------------- Form: Add Habit ---------------------- */

if (form) {
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    const title = input.value.trim();
    const notes = notesInput ? notesInput.value.trim() : "";
    if (!title) {
      alert("Enter a habit name.");
      return;
    }
    const newHabit = {
      id: uid(),
      title: title,
      notes: notes,
      created: todayISO(),
      completions: []
    };
    habits.unshift(newHabit); // add to top
    saveHabits(habits);
    input.value = "";
    if (notesInput) notesInput.value = "";
    render();
  });
}

/* ---------------------- Clear All ---------------------- */

if (clearAllBtn) {
  clearAllBtn.addEventListener("click", function () {
    if (!confirm("Clear all habits? This cannot be undone.")) return;
    habits = [];
    saveHabits(habits);
    render();
  });
}

/* ---------------------- Sorting ---------------------- */

if (sortSelect) {
  sortSelect.addEventListener("change", render);
}

/* ---------------------- Dark Mode ---------------------- */

const THEME_KEY = "ht_theme";

function applyTheme(theme) {
  if (theme === "dark") {
    document.body.classList.add("dark");
    if (themeToggle) themeToggle.textContent = "🌞 Light";
  } else {
    document.body.classList.remove("dark");
    if (themeToggle) themeToggle.textContent = "🌙 Dark";
  }
  localStorage.setItem(THEME_KEY, theme);
}

if (themeToggle) {
  themeToggle.addEventListener("click", function () {
    const current = localStorage.getItem(THEME_KEY) || "light";
    const next = current === "dark" ? "light" : "dark";
    applyTheme(next);
  });
}
// apply saved theme on load
applyTheme(localStorage.getItem(THEME_KEY) || "light");

/* ---------------------- Init ---------------------- */

// set the daily quote and render the UI initially
setDailyQuote();
render();
