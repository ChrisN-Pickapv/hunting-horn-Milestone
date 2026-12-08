// Hunting Horn Anon - Milestone 2: dynamic behavior (plain JavaScript + DOM)
"use strict";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/* ---------- Shared: theme toggle (saved) + mobile nav ---------- */
function initTheme() {
  const header = $(".site-header");
  const nav = $(".site-header nav");
  if (!header || !nav) return;

  let saved = "grey";
  try { saved = localStorage.getItem("hha-theme") || "grey"; } catch (e) { /* storage blocked */ }
  document.body.classList.toggle("light", saved === "light");

  const themeBtn = document.createElement("button");
  themeBtn.type = "button";
  themeBtn.className = "icon-btn";
  const syncTheme = () => {
    const light = document.body.classList.contains("light");
    themeBtn.textContent = light ? "Dark theme" : "Light theme";
    themeBtn.setAttribute("aria-pressed", String(light));
  };
  themeBtn.addEventListener("click", () => {
    const light = document.body.classList.toggle("light");
    try { localStorage.setItem("hha-theme", light ? "light" : "grey"); } catch (e) { /* ignore */ }
    syncTheme();
  });
  syncTheme();

  const menuBtn = document.createElement("button");
  menuBtn.type = "button";
  menuBtn.className = "icon-btn menu-btn";
  menuBtn.textContent = "Menu";
  menuBtn.setAttribute("aria-expanded", "false");
  menuBtn.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", String(open));
  });

  header.append(menuBtn);
  nav.append(themeBtn);
}

/* ---------- Songs: search + category filter ---------- */
function initSongs() {
  const input = $("#song-search");
  const chips = $$("#song-filters .chip");
  const items = $$("#song-list li");
  const status = $("#song-status");
  let category = "all";

  function apply() {
    const q = input.value.trim().toLowerCase();
    let shown = 0;
    items.forEach(li => {
      const matchText = li.textContent.toLowerCase().includes(q);
      const matchCat = category === "all" || li.dataset.category === category;
      const show = matchText && matchCat;
      li.hidden = !show;
      if (show) shown++;
    });
    status.textContent = shown === 0
      ? "No songs match. Clear the search or pick All."
      : `Showing ${shown} of ${items.length} songs.`;
  }

  input.addEventListener("input", apply);
  chips.forEach(chip => chip.addEventListener("click", () => {
    category = chip.dataset.filter;
    chips.forEach(c => c.classList.toggle("active", c === chip));
    apply();
  }));
  apply();
}

/* ---------- Horn types: picker ---------- */
function initHorns() {
  const form = $("#horn-quiz");
  const out = $("#horn-result");

  const results = {
    "solo-damage": ["Attack horn", "You hunt alone and want kills fast. Keep your own attack buffs running and aim for the head."],
    "solo-protect": ["Support horn, with your own healing", "Alone, defense and healing songs keep you standing. Add an attack song once you feel safe."],
    "team-damage": ["Attack horn with one team song", "Hit hard, and pick up a song your friends can use so you still help the party."],
    "team-protect": ["Support horn", "Stay near your allies, time defense and healing songs before big attacks."]
  };

  form.addEventListener("submit", e => {
    e.preventDefault();
    const data = new FormData(form);
    const [title, text] = results[`${data.get("party")}-${data.get("goal")}`];
    out.replaceChildren();
    const h = document.createElement("h3");
    h.textContent = title;
    const p = document.createElement("p");
    p.textContent = text;
    out.append(h, p);
    out.hidden = false;
  });
}

/* ---------- Moves: search, group filter, sortable tables ---------- */
function initMoves() {
  const tables = $$("table.compare");
  const search = $("#move-search");
  const group = $("#move-group");
  const status = $("#move-status");

  tables.forEach(table => {
    const heading = table.closest("section").querySelector("h2");
    table.dataset.group = heading ? heading.textContent : "Moves";
    const opt = document.createElement("option");
    opt.value = table.dataset.group;
    opt.textContent = table.dataset.group;
    group.append(opt);

    // click a header to sort that column (click again to reverse)
    $$("thead th", table).forEach((th, col) => {
      th.tabIndex = 0;
      th.setAttribute("role", "button");
      th.title = "Click to sort";
      const sort = () => {
        const asc = th.dataset.dir !== "asc";
        $$("thead th", table).forEach(o => delete o.dataset.dir);
        th.dataset.dir = asc ? "asc" : "desc";
        const body = $("tbody", table);
        const rows = $$("tr", body).sort((a, b) => {
          const x = a.cells[col].textContent.trim();
          const y = b.cells[col].textContent.trim();
          return asc ? x.localeCompare(y) : y.localeCompare(x);
        });
        rows.forEach(r => body.append(r));
      };
      th.addEventListener("click", sort);
      th.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sort(); } });
    });
  });

  function apply() {
    const q = search.value.trim().toLowerCase();
    let shown = 0, total = 0;
    tables.forEach(table => {
      const tableVisible = group.value === "all" || group.value === table.dataset.group;
      let rowsShown = 0;
      $$("tbody tr", table).forEach(row => {
        total++;
        const show = tableVisible && row.textContent.toLowerCase().includes(q);
        row.hidden = !show;
        if (show) rowsShown++;
      });
      shown += rowsShown;
      table.closest("section").hidden = rowsShown === 0;
    });
    status.textContent = shown === 0
      ? "No moves match. Try a shorter search."
      : `Showing ${shown} of ${total} moves.`;
  }
  search.addEventListener("input", apply);
  group.addEventListener("change", apply);
  apply();
}

/* ---------- Mechanics: note queue simulator ---------- */
function initMechanics() {
  // Made-up example melodies for practice only (last 3 notes must match)
  const melodies = [
    { name: "Attack up", notes: [1, 1, 2] },
    { name: "Defense up", notes: [2, 3, 1] },
    { name: "Healing", notes: [3, 3, 1] },
    { name: "Stamina boost", notes: [1, 2, 3] }
  ];
  const MAX_NOTES = 4, MAX_SONGS = 3;
  let notes = [], songs = [];

  const noteList = $("#sim-notes");
  const songList = $("#sim-songs");
  const status = $("#sim-status");

  $("#sim-melodies").append(...melodies.map(m => {
    const li = document.createElement("li");
    li.textContent = `${m.name}: Note ${m.notes.join(", Note ")}`;
    return li;
  }));

  function renderSlots(list, items, size, emptyText) {
    list.replaceChildren();
    for (let i = 0; i < size; i++) {
      const li = document.createElement("li");
      li.textContent = items[i] !== undefined ? items[i] : emptyText;
      li.className = items[i] !== undefined ? "filled" : "";
      list.append(li);
    }
  }
  function render() {
    renderSlots(noteList, notes.map(n => `Note ${n}`), MAX_NOTES, "-");
    renderSlots(songList, songs, MAX_SONGS, "-");
  }

  function addNote(n) {
    notes.push(n);
    if (notes.length > MAX_NOTES) notes.shift(); // oldest note is pushed out
    const match = melodies.find(m => m.notes.every((v, i) => notes[notes.length - 3 + i] === v));
    if (match) {
      if (songs.length >= MAX_SONGS) {
        status.textContent = `${match.name} matched, but the song queue is full. Press Perform first.`;
      } else {
        songs.push(match.name);
        notes = [];
        status.textContent = `${match.name} stored.`;
      }
    } else {
      status.textContent = `Added Note ${n}.`;
    }
    render();
  }

  $$("[data-note]").forEach(btn => btn.addEventListener("click", () => addNote(Number(btn.dataset.note))));

  $("#sim-perform").addEventListener("click", () => {
    if (songs.length === 0) {
      status.textContent = "No songs stored. Match a melody first.";
      return;
    }
    status.textContent = `Performed: ${songs.join(", ")}.`;
    songs = [];
    render();
  });

  $("#sim-reset").addEventListener("click", () => {
    notes = []; songs = [];
    status.textContent = "Reset. Press a note to begin.";
    render();
  });

  render();
}

/* ---------- Advanced: level picker + collapsible tips ---------- */
function initAdvanced() {
  const pick = $("#level-pick");
  const status = $("#level-status");
  const rows = $$("#level-table tbody tr");

  rows.forEach(row => {
    const opt = document.createElement("option");
    opt.value = row.cells[0].textContent;
    opt.textContent = row.cells[0].textContent;
    pick.append(opt);
  });

  const nextTips = {
    Inexperienced: "Learn the basic songs first and practice rolling out of recitals.",
    Intermediate: "Start refreshing songs before they run out.",
    Advanced: "Work on baiting attacks and landing Hilt Stab counters.",
    Expert: "Try refreshing buffs only when needed and scripting your openings.",
    Speedrunner: "You are at the top of this list. Learn each matchup in detail."
  };

  pick.addEventListener("change", () => {
    rows.forEach(r => r.classList.toggle("highlight", r.cells[0].textContent === pick.value));
    status.textContent = pick.value ? nextTips[pick.value] : "";
  });

  // each tip heading expands/collapses its text
  const items = $$("#tips li");
  items.forEach(li => {
    const h = $("h2", li);
    h.tabIndex = 0;
    h.setAttribute("role", "button");
    h.setAttribute("aria-expanded", "true");
    const toggle = () => {
      const p = $("p", li);
      p.hidden = !p.hidden;
      h.setAttribute("aria-expanded", String(!p.hidden));
    };
    h.addEventListener("click", toggle);
    h.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
  });

  const toggleAll = $("#tips-toggle");
  toggleAll.addEventListener("click", () => {
    const collapse = toggleAll.textContent.startsWith("Collapse");
    items.forEach(li => {
      $("p", li).hidden = collapse;
      $("h2", li).setAttribute("aria-expanded", String(!collapse));
    });
    toggleAll.textContent = collapse ? "Expand all tips" : "Collapse all tips";
  });
}

/* ---------- Songs: combo player (notes 1/2/3, song queue of 3) ---------- */
function initCombo() {
  // Melodies read from the in-game song list (1 = purple, 2 = red, 3 = green)
  const melodies = [
    { name: "Self-Improvement", notes: [1, 1] },
    { name: "Attack Up (L)", notes: [1, 2, 3, 1] },
    { name: "Health Recovery (S)", notes: [1, 3, 1] },
    { name: "Recovery Speed (L)", notes: [3, 3, 2, 1] },
    { name: "Echo Wave (Blunt)", notes: [1, 3, 2] },
    { name: "Melody of Life", notes: [2, 3, 1, 3] }
  ];
  const MAX_NOTES = 5, MAX_SONGS = 3;
  const FREQ = { 1: 392, 2: 523.25, 3: 659.25 };
  let notes = [], songs = [];
  let ctx = null;

  const noteSlots = $("#combo-slots");
  const songSlots = $("#combo-songs");
  const status = $("#combo-status");
  if (!noteSlots || !songSlots) return;

  $("#combo-list").append(...melodies.map(m => {
    const li = document.createElement("li");
    li.textContent = `${m.name}: ${m.notes.join(", ")}`;
    return li;
  }));

  // Every melody that ends on the newest note. Notes can be shared between songs.
  function matchesEnding() {
    return melodies
      .filter(m => m.notes.length <= notes.length &&
        m.notes.every((v, i) => notes[notes.length - m.notes.length + i].n === v))
      .sort((a, b) => b.notes.length - a.notes.length);
  }

  function fillSlots(list, items, size, classFor) {
    list.replaceChildren();
    for (let i = 0; i < size; i++) {
      const li = document.createElement("li");
      if (items[i] !== undefined) {
        li.textContent = items[i];
        li.className = "filled " + classFor(i);
      } else {
        li.textContent = "-";
      }
      list.append(li);
    }
  }

  function render() {
    fillSlots(noteSlots, notes.map(o => `Note ${o.n}`), MAX_NOTES,
      i => `n${notes[i].n}` + (notes[i].used ? " used" : ""));
    fillSlots(songSlots, songs, MAX_SONGS, () => "");
  }

  function tone(n, delay) {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = FREQ[n];
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.35);
  }

  function add(n) {
    notes.push({ n, used: false });
    if (notes.length > MAX_NOTES) notes.shift(); // oldest note is pushed out
    try { tone(n, 0); } catch (e) { /* audio blocked */ }
    const found = matchesEnding();
    if (found.length) {
      const replaced = [];
      found.forEach(m => {
        if (songs.length >= MAX_SONGS) replaced.push(songs.shift());
        songs.push(m.name);
        notes.slice(-m.notes.length).forEach(o => { o.used = true; }); // dimmed = part of a song
      });
      status.textContent = `${found.map(m => m.name).join(" + ")} stored.` +
        (replaced.length ? ` Replaced ${replaced.join(", ")}.` : "");
    } else {
      status.textContent = `Added Note ${n}.`;
    }
    render();
  }

  function play() {
    if (songs.length === 0) { status.textContent = "No songs stored. Match a melody first."; return; }
    // play the stored songs' notes in order, one after another
    try {
      let step = 0;
      songs.forEach(name => {
        melodies.find(m => m.name === name).notes.forEach(n => tone(n, step++ * 0.35));
        step++; // short gap between songs
      });
    } catch (e) { /* audio blocked */ }
    status.textContent = `Melody Effect activated! ${songs.join(" + ")}`;
  }

  $$("[data-combo-note]").forEach(b => b.addEventListener("click", () => add(Number(b.dataset.comboNote))));
  $("#combo-play").addEventListener("click", play);
  $("#combo-clear").addEventListener("click", () => {
    notes = []; songs = [];
    status.textContent = "Cleared. Press a note to begin.";
    render();
  });
  document.addEventListener("keydown", e => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (["1", "2", "3"].includes(e.key)) add(Number(e.key));
    else if (e.key === "Backspace") {
      notes.pop();
      render();
    }
  });
  status.textContent = "Press a note to begin.";
  render();
}

/* ---------- Start ---------- */
document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  const page = document.body.dataset.page;
  const pages = { songs: () => { initSongs(); initCombo(); }, horns: initHorns, moves: initMoves, mechanics: initMechanics, advanced: initAdvanced };
  if (pages[page]) pages[page]();
});
