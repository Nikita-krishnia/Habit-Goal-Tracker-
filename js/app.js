/* js/app.js
   Habit & Goal Tracker - frontend logic
   - Features: add/edit/delete habit, notes, mark done, streaks, weekly progress
   - Sorting, daily quote, dark mode (persisted), clear all, localStorage persistence
*/

/* ---------------------- Utilities ---------------------- */
const todayISO = () => new Date().toISOString().slice(0, 10);
const daysDiff = (a, b) => Math.round((new Date(a) - new Date(b)) / 86400000);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------------------- Storage ---------------------- */
const STORAGE_KEY = 'habits_v1';
let habits = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
}

/* ---------------------- DOM Elements ---------------------- */
const form = document.getElementById('addForm');
const input = document.getElementById('habitInput');
const notesInput = document.getElementById('habitNotes');
const grid = document.getElementById('grid');
const clearAllBtn = document.getElementById('clearAll');
const sortSelect = document.getElementById('sortHabits');
const themeToggle = document.getElementById('themeToggle');
const dailyQuoteEl = document.getElementById('dailyQuote');
const root = document.documentElement;

/* ---------------------- Quotes (one-per-day) ---------------------- */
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
  // deterministic quote per day
  const d = new Date().toISOString().slice(0, 10); // yyyy-mm-dd
  // simple hash: sum of char codes
  let s = 0;
  for (let ch of d) s += ch.charCodeAt(0);
  const idx = s % quotes.length;
  dailyQuoteEl.textContent = quotes[idx];
}

/* ---------------------- Streak and Weekly Helpers ---------------------- */

// Compute current streak (consecutive days up to today) given completions array (ISO strings)
function computeStreak(completions) {
  if (!completions || completions.length === 0) return 0;
  const set = new Set(completions);
  let streak = 0;
  let d = new Date();
  while (true) {
    const iso = d.toISOString().slice(0, 10);
    if (set.has(iso)) {
      streak++;
      d.setDate(d.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

// Return array of last 7 days ISO strings (from oldest to newest)
function last7Days() {
  const arr = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    arr.push(d.toISOString().slice(0, 10));
  }
  return arr;
}

// Map weekly presence (1 or 0) for last 7 days
function weeklyMap(completions) {
  const days = last7Days();
  const set = new Set(completions || []);
  return days.map(day => (set.has(day) ? 1 : 0));
}

/* ---------------------- Rendering ---------------------- */

function render() {
  // apply sorting selection
  const sortBy = sortSelect ? sortSelect.value : 'newest';
  let list = [...habits];
  if (sortBy === 'newest') list.sort((a, b) => (b.created.localeCompare(a.created)));
  else if (sortBy === 'oldest') list.sort((a, b) => (a.created.localeCompare(b.created)));
  else if (sortBy === 'streak') list.sort((a, b) => (computeStreak(b.completions) - computeStreak(a.completions)));
  else if (sortBy === 'name') list.sort((a, b) => a.title.localeCompare(b.title));

  grid.innerHTML = '';

  if (list.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'muted';
    empty.textContent = 'No habits yet — add one to begin!';
    grid.appendChild(empty);
    return;
  }

  list.forEach(h => {
    const el = document.createElement('div');
    el.className = 'habit card'; // reuse card styles

    // Header: title, created date, edit button
    const head = document.createElement('div');
    head.className = 'habit-head';
    const titleWrap = document.createElement('div');
    titleWrap.innerHTML = `<div class="title">${escapeHtml(h.title)}</div><div class="muted">Created: ${h.created}</div>`;

    const right = document.createElement('div');
    right.style.display = 'flex';
    right.style.gap = '8px';
    right.style.alignItems = 'center';

    // Streak
    const streakCount = computeStreak(h.completions || []);
    const streakEl = document.createElement('div');
    streakEl.className = 'streak';
    streakEl.textContent = streakCount + ' day' + (streakCount !== 1 ? 's' : '');
    right.appendChild(streakEl);

    // Edit button
    const editBtn = document.createElement('button');
    editBtn.className = 'small';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => editHabit(h.id));
    right.appendChild(editBtn);

    head.appendChild(titleWrap);
    head.appendChild(right);

    // Notes (if present)
    if (h.notes) {
      const notesEl = document.createElement('div');
      notesEl.className = 'muted small';
      notesEl.style.margin = '0.5rem 0';
      notesEl.textContent = h.notes;
      el.appendChild(head);
      el.appendChild(notesEl);
    } else {
      el.appendChild(head);
    }

    // Buttons row: mark done + weekly and progress + delete
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.gap = '0.6rem';
    row.style.alignItems = 'center';
    row.style.marginTop = '0.6rem';

    // Done button: toggle today's completion
    const doneBtn = document.createElement('button');
    doneBtn.className = 'done-btn small';
    const doneToday = (h.completions || []).includes(todayISO());
    if (doneToday) {
      doneBtn.textContent = 'Done today ✓';
      doneBtn.classList.add('done');
    } else {
      doneBtn.textContent = 'Mark Done';
    }
    doneBtn.addEventListener('click', () => {
      toggleDone(h.id);
    });
    row.appendChild(doneBtn);

    // Weekly dots
    const weeklyRow = document.createElement('div');
    weeklyRow.className = 'weekly small';
    const week = weeklyMap(h.completions || []);
    week.forEach((v, i) => {
      const d = document.createElement('div');
      d.className = 'day' + (v ? ' active' : '');
      d.title = last7Days()[i];
      weeklyRow.appendChild(d);
    });
    row.appendChild(weeklyRow);

    // Progress bar (percent of last 7 days)
    const progressWrap = document.createElement('div');
    progressWrap.style.flex = '1';
    progressWrap.style.marginLeft = '8px';
    progressWrap.style.minWidth = '90px';
    const percent = Math.round((week.reduce((a, b) => a + b, 0) / 7) * 100);
    progressWrap.innerHTML = `
      <div class="small muted" style="margin-bottom:4px">Week: ${percent}%</div>
      <div class="progress-bar" aria-hidden="true" style="background:#eef2f7;border-radius:8px;height:10px;overflow:hidden">
        <div class="progress-fill" style="width:${percent}%;height:100%;background:var(--accent);transition:width .4s"></div>
      </div>
    `;
    row.appendChild(progressWrap);

    // Delete button
    const del = document.createElement('button');
    del.className = 'small';
    del.textContent = 'Delete';
    del.style.marginLeft = 'auto';
    del.addEventListener('click', () => {
      if (confirm('Delete this habit?')) {
        habits = habits.filter(x => x.id !== h.id);
        save();
        render();
      }
    });
    row.appendChild(del);

    el.appendChild(row);

    grid.appendChild(el);
  });
}

/* ---------------------- Core Actions ---------------------- */

function toggleDone(id) {
  const h = habits.find(x => x.id === id);
  if (!h) return;
  const set = new Set(h.completions || []);
  const today = todayISO();
  if (set.has(today)) {
    set.delete(today); // allow undo
  } else {
    set.add(today);
  }
  h.completions = Array.from(set).sort();
  save();
  render();
}

function editHabit(id) {
  const h = habits.find(x => x.id === id);
  if (!h) return;
  // Use simple prompts for easy implementation
  const newTitle = prompt('Edit habit name:', h.title);
  if (newTitle === null) return; // cancelled
  const newNotes = prompt('Edit notes (optional):', h.notes || '');
  if (newTitle.trim() === '') {
    alert('Habit name cannot be empty.');
    return;
  }
  h.title = newTitle.trim();
  h.notes = newNotes ? newNotes.trim() : '';
  save();
  render();
}

/* ---------------------- Form: Add Habit ---------------------- */
form.addEventListener('submit', e => {
  e.preventDefault();
  const v = input.value.trim();
  const notes = notesInput ? notesInput.value.trim() : '';
  if (!v) return alert('Enter a habit name.');
  const newH = {
    id: uid(),
    title: v,
    notes: notes,
    created: todayISO(),
    completions: []
  };
  habits.unshift(newH); // newest first
  save();
  input.value = '';
  if (notesInput) notesInput.value = '';
  render();
});

/* ---------------------- Clear All ---------------------- */
clearAllBtn.addEventListener('click', () => {
  if (!confirm('Clear all habits? This cannot be undone.')) return;
  habits = [];
  save();
  render();
});

/* ---------------------- Sorting ---------------------- */
if (sortSelect) {
  sortSelect.addEventListener('change', render);
}

/* ---------------------- Dark Mode ---------------------- */
const THEME_KEY = 'ht_theme';
function applyTheme(theme) {
  if (theme === 'dark') {
    document.body.classList.add('dark');
    if (themeToggle) themeToggle.textContent = '🌞 Light';
  } else {
    document.body.classList.remove('dark');
    if (themeToggle) themeToggle.textContent = '🌙 Dark';
  }
  // save selection
  localStorage.setItem(THEME_KEY, theme);
}

themeToggle && themeToggle.addEventListener('click', () => {
  const current = localStorage.getItem(THEME_KEY) || 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
});

// Load persisted theme on startup
const savedTheme = localStorage.getItem(THEME_KEY) || 'light';
applyTheme(savedTheme);

/* ---------------------- Escape HTML (safety) ---------------------- */
function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>"']/g, function (m) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
  });
}

/* ---------------------- Init ---------------------- */
setDailyQuote();
render();

/* Optionally: expose habits for debugging
window.__habits = habits;
*/
