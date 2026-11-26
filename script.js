/* =============================================================
   MessMate — shared script.js (vanilla JS, no libraries)
   Every page declares <body data-page="home|student|staff|about">
   and this file dispatches to the right set of functions.

   Sections:
     1. Constants & localStorage helpers
     2. Demo data seeding (20 students, menu, feedback)
     3. Shared UI: theme toggle, hamburger nav, count-up
     4. index.html  — menu cards, live stats, hero coupon
     5. student.html — login, 7x4 planner, impact, feedback
     6. staff.html  — gate, headcount, chart, table, report
     7. about.html  — contact form
     8. Boot
   ============================================================= */

/* ---------- 1. Constants & localStorage helpers ---------- */

// localStorage keys used by the whole project
const KEYS = {
  theme: "messmate.theme",
  students: "messmate.students",
  me: "messmate.me",
  menu: "messmate.menu",
  feedback: "messmate.feedback",
  settings: "messmate.settings",
  contact: "messmate.contact",
  guest: "messmate.guest",
  staffAuth: "messmate.staffAuth"
};

// The four meals, their serving times and the icons used across pages
const MEALS = [
  { key: "breakfast", label: "Breakfast", time: "07:30", icon: "🥣" },
  { key: "lunch",     label: "Lunch",     time: "13:00", icon: "🍛" },
  { key: "snacks",    label: "Snacks",    time: "17:00", icon: "🍵" },
  { key: "dinner",    label: "Dinner",    time: "20:30", icon: "🍽️" }
];

// Default laminated menu — staff can override any day from staff.html
const DEFAULT_MENU = {
  breakfast: ["Kanda Poha", "Masala Omelette", "Milk & Filter Coffee"],
  lunch:     ["Veg Pulao", "Dal Tadka", "Mix Veg Sabzi", "Curd & Salad"],
  snacks:    ["Fried Samosa", "Masala Chai", "Boiled Eggs (2)"],
  dinner:    ["Paneer Butter Masala", "Tawa Roti (4)", "Jeera Rice", "Kheer"]
};

// Safety buffer used for the "what to cook" recommendation
const COOK_BUFFER = 1.1;
// Cutoff rule: a meal inside the next 3 hours cannot be changed
const CUTOFF_MS = 3 * 60 * 60 * 1000;

// Default plate economics (editable from the staff dashboard)
const DEFAULT_SETTINGS = { gPerPlate: 350, costPerPlate: 40 };

// Read a JSON value from localStorage with a safe fallback
function loadStore(strKey, fallback) {
  try {
    const raw = localStorage.getItem(strKey);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (err) {
    console.warn("MessMate: could not read " + strKey, err);
    return fallback;
  }
}

// Write a JSON value to localStorage
function saveStore(strKey, value) {
  localStorage.setItem(strKey, JSON.stringify(value));
}

// ISO date string (YYYY-MM-DD) for today plus/minus an offset in days
function isoDate(intOffsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + intOffsetDays);
  return d.toISOString().slice(0, 10);
}

// Format an ISO date as "Mon, 12 Jan" for headings
function prettyDate(strISO) {
  const d = new Date(strISO + "T00:00:00");
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

// Full date + time stamp for feedback lists
function stampNow() {
  return Date.now();
}

/* ---------- 2. Demo data seeding ---------- */

// 20 demo residents of PCCOE Boys Hostel (name, room, 6-digit ID)
const DEMO_ROSTER = [
  ["Aarav Sharma", "A-101", "210457"], ["Vivaan Patil", "A-102", "210463"],
  ["Aditya Joshi", "A-103", "210488"], ["Reyansh Kulkarni", "A-104", "210502"],
  ["Krishna Deshmukh", "A-105", "210517"], ["Ishaan Pawar", "A-106", "210533"],
  ["Arjun Mehta", "A-201", "210548"], ["Rahul Sawant", "A-202", "210561"],
  ["Saurabh Chavan", "A-203", "210574"], ["Nikhil Rao", "A-204", "210590"],
  ["Om Jadhav", "B-101", "210603"], ["Shreyas Bhosale", "B-102", "210618"],
  ["Karan Shinde", "B-103", "210627"], ["Pranav Kadam", "B-104", "210641"],
  ["Rohan Gaikwad", "B-201", "210655"], ["Siddharth Naik", "B-202", "210669"],
  ["Yash Thorat", "C-101", "210672"], ["Divyank More", "C-102", "210688"],
  ["Harsh Salunkhe", "C-103", "210701"], ["Manav Bhide", "C-201", "210716"]
];

// Build one student object with a random 15-day meal plan (past 7 + next 7)
function buildDemoStudent(arrRow, intIndex) {
  const [strName, strRoom, strSid] = arrRow;
  const plan = {};
  // A quarter of the batch skips more often, so the chart has shape
  const skipChance = intIndex % 4 === 0 ? 0.42 : 0.2;

  for (let intOffset = -7; intOffset <= 7; intOffset++) {
    const strDate = isoDate(intOffset);
    plan[strDate] = {};
    MEALS.forEach((objMeal) => {
      plan[strDate][objMeal.key] = Math.random() < skipChance ? "skip" : "eat";
    });
    plan[strDate].updates = 0;
  }
  return { strName, strRoom, strSid, plan };
}

// Seed the 20 demo students (first visit only)
function seedStudents() {
  const arrStudents = DEMO_ROSTER.map(buildDemoStudent);
  saveStore(KEYS.students, arrStudents);
  return arrStudents;
}

// Seed the menu for the next 14 days so Home always has something to show
function seedMenu() {
  const menu = {};
  for (let intOffset = 0; intOffset < 14; intOffset++) {
    menu[isoDate(intOffset)] = { ...DEFAULT_MENU, breakfast: [...DEFAULT_MENU.breakfast] };
  }
  saveStore(KEYS.menu, menu);
  return menu;
}

// Seed a few realistic feedback entries (the list still handles "empty")
function seedFeedback() {
  const samples = [
    { strName: "Aarav Sharma", strRoom: "A-101", strMeal: "lunch", intRating: 4, strComment: "Pulao was a bit under-salted, dal was great.", ts: stampNow() - 86400000 },
    { strName: "Rohan Gaikwad", strRoom: "B-201", strMeal: "dinner", intRating: 5, strComment: "Paneer butter masala — best of the week.", ts: stampNow() - 43200000 },
    { strName: "Yash Thorat", strRoom: "C-101", strMeal: "breakfast", intRating: 2, strComment: "Poha was cold today, please keep it covered.", ts: stampNow() - 7200000 }
  ];
  saveStore(KEYS.feedback, samples);
}

// Called once per page load: make sure every store exists
function ensureSeedData() {
  if (!loadStore(KEYS.students, null)) seedStudents();
  if (!loadStore(KEYS.menu, null)) seedMenu();
  if (!loadStore(KEYS.feedback, null)) seedFeedback();
  if (!loadStore(KEYS.settings, null)) saveStore(KEYS.settings, DEFAULT_SETTINGS);
  if (!loadStore(KEYS.guest, null)) saveStore(KEYS.guest, { strDate: "", strMeal: "", skipped: false });
}

// The full roster = demo students + the signed-in student (if any)
function getRoster() {
  const arrStudents = loadStore(KEYS.students, []);
  const me = loadStore(KEYS.me, null);
  if (me && !arrStudents.some((s) => s.strSid === me.strSid)) {
    return [...arrStudents, { ...me, isSelf: true }];
  }
  return arrStudents;
}

// Plan status for a person/date/meal — defaults to "eat" when unregistered
function getStatus(objPerson, strDate, strMeal) {
  const day = objPerson.plan && objPerson.plan[strDate];
  if (!day) return "eat";
  return day[strMeal] === "skip" ? "skip" : "eat";
}

// Count of students skipping one specific meal on one date
function countSkipping(strDate, strMeal) {
  return getRoster().filter((p) => getStatus(p, strDate, strMeal) === "skip").length;
}

// Total skips across all four meals for one date
function countSkipsForDay(strDate) {
  return MEALS.reduce((intSum, m) => intSum + countSkipping(strDate, m.key), 0);
}

// Total skips across all meals for a run of days ending today
function countSkipsForRange(intDays) {
  let intTotal = 0;
  for (let i = intDays - 1; i >= 0; i--) intTotal += countSkipsForDay(isoDate(-i));
  return intTotal;
}

/* ---------- 3. Shared UI: theme, nav, count-up ---------- */

// Apply the saved theme before anything else paints
function initTheme() {
  const strSaved = loadStore(KEYS.theme, "light");
  document.documentElement.setAttribute("data-theme", strSaved);
  const btnTheme = document.getElementById("btnTheme");
  if (!btnTheme) return;
  updateThemeButton(strSaved);
  btnTheme.addEventListener("click", () => {
    const strNext = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", strNext);
    saveStore(KEYS.theme, strNext);
    updateThemeButton(strNext);
  });
}

// Swap the moon/sun glyph + accessible label on the theme button
function updateThemeButton(strMode) {
  const btnTheme = document.getElementById("btnTheme");
  if (!btnTheme) return;
  btnTheme.textContent = strMode === "dark" ? "☀️" : "🌙";
  btnTheme.setAttribute("aria-label", strMode === "dark" ? "Switch to light mode" : "Switch to dark mode");
  btnTheme.title = btnTheme.getAttribute("aria-label");
}

// Mobile hamburger + current-page highlighting + footer year
function initNav() {
  const btnBurger = document.getElementById("btnBurger");
  const listLinks = document.getElementById("navLinks");

  if (btnBurger && listLinks) {
    btnBurger.addEventListener("click", () => {
      const blnOpen = listLinks.classList.toggle("is-open");
      btnBurger.setAttribute("aria-expanded", String(blnOpen));
    });
    // Close the panel after choosing a link (small screens)
    listLinks.addEventListener("click", (e) => {
      if (e.target.matches(".nav__link")) {
        listLinks.classList.remove("is-open");
        btnBurger.setAttribute("aria-expanded", "false");
      }
    });
  }

  // Mark the active link for the current page
  const strPage = document.body.dataset.page;
  document.querySelectorAll(".nav__link").forEach((link) => {
    if (link.dataset.page === strPage) link.setAttribute("aria-current", "page");
  });

  const elYear = document.getElementById("year");
  if (elYear) elYear.textContent = new Date().getFullYear();
}

// Roll a number from its current value to the target (mechanical counter).
// el.dataset.dec = number of decimal places (used for the kg figure).
function animateNumber(el, numTarget, intDuration = 1200) {
  const intDec = Number(el.dataset.dec || 0);
  const numScale = Math.pow(10, intDec);
  const intTarget = Math.round(numTarget * numScale);
  const intStart = Math.round(Number(el.dataset.current || 0) * numScale);
  const blnReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function paint(intValue) {
    el.firstChild.nodeValue = formatNumber(intValue / numScale, intDec);
  }

  if (blnReduced || intTarget === intStart) {
    el.dataset.current = numTarget;
    paint(intTarget);
    return;
  }
  const intFrom = performance.now();
  function frame(intNow) {
    const p = Math.min((intNow - intFrom) / intDuration, 1);
    const eased = 1 - Math.pow(1 - p, 3); // ease-out cubic
    const intValue = Math.round(intStart + (intTarget - intStart) * eased);
    paint(intValue);
    if (p < 1) requestAnimationFrame(frame);
    else el.dataset.current = numTarget;
  }
  requestAnimationFrame(frame);
}

// Indian-grouped number formatting (1,234), with optional decimals
function formatNumber(numValue, intDec = 0) {
  return numValue.toLocaleString("en-IN", {
    minimumFractionDigits: intDec,
    maximumFractionDigits: intDec
  });
}

// Watch the dark stats band and roll its figures up the first time it appears
function watchCounters() {
  const band = document.getElementById("statsBand");
  if (!band) return;
  const ob = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      renderStats(true); // counts 0 -> today's real numbers
      ob.unobserve(entry.target);
    });
  }, { threshold: 0.3 });
  ob.observe(band);
}

/* ---------- 4. index.html: menu cards, live stats, hero coupon ---------- */

// Render the four menu cards from the stored menu (staff edits show up here)
function renderMenuCards() {
  const grid = document.getElementById("menuGrid");
  if (!grid) return;
  const menu = loadStore(KEYS.menu, {});
  const todayMenu = menu[isoDate(0)] || DEFAULT_MENU;

  grid.innerHTML = MEALS.map((m, i) => `
    <article class="menu-card">
      <span class="menu-card__serial">NO. ${String(i + 1).padStart(2, "0")}</span>
      <div class="menu-card__head">
        <span class="menu-card__icon" role="img" aria-label="${m.label}">${m.icon}</span>
        <span class="menu-card__time">${m.time} IST</span>
      </div>
      <h3>${m.label}</h3>
      <ul>${(todayMenu[m.key] || []).map((dish) => `<li>${escapeHtml(dish)}</li>`).join("")}</ul>
    </article>`).join("");

  const elDate = document.getElementById("menuDate");
  if (elDate) elDate.textContent = prettyDate(isoDate(0));
}

// Compute today's headline numbers: skips, kg of food, rupees
function computeTodayStats() {
  const settings = loadStore(KEYS.settings, DEFAULT_SETTINGS);
  const guest = loadStore(KEYS.guest, { strDate: "", strMeal: "", skipped: false });
  let intSkips = countSkipsForDay(isoDate(0));
  // The hero switch counts as one extra student skipping
  if (guest.skipped && guest.strDate === isoDate(0)) intSkips += 1;

  return {
    intSkips,
    numKg: (intSkips * settings.gPerPlate) / 1000,
    numRupees: intSkips * settings.costPerPlate
  };
}

// Refresh the three figures in the enamel-green band
function renderStats(blnAnimate = true) {
  const objStats = computeTodayStats();
  // Each id sits on the <span class="num"> so the roll can rewrite its text node
  const map = [
    ["statSkips", objStats.intSkips],
    ["statKg", Math.round(objStats.numKg * 10) / 10],
    ["statRupees", objStats.numRupees]
  ];
  map.forEach(([strId, numValue]) => {
    const el = document.getElementById(strId);
    if (!el) return;
    if (blnAnimate) animateNumber(el, numValue);
    else {
      el.dataset.current = numValue;
      el.firstChild.nodeValue = formatNumber(numValue, Number(el.dataset.dec || 0));
    }
  });
}

// Pick the next meal of today (or tomorrow's breakfast after dinner)
function nextMeal() {
  const now = new Date();
  for (const m of MEALS) {
    const dt = new Date(`${isoDate(0)}T${m.time}:00`);
    if (dt > now) return { ...m, dt, strDate: isoDate(0) };
  }
  const first = MEALS[0];
  return { ...first, dt: new Date(`${isoDate(1)}T${first.time}:00`), strDate: isoDate(1) };
}

// Build the hero coupon: next meal, dish, serial and the working skip switch
function renderHeroCoupon() {
  const box = document.getElementById("coupon");
  if (!box) return;
  const meal = nextMeal();
  const menu = loadStore(KEYS.menu, {});
  const dishes = (menu[meal.strDate] || DEFAULT_MENU)[meal.key];
  const guest = loadStore(KEYS.guest, { strDate: "", strMeal: "", skipped: false });
  const blnSkipped = guest.skipped && guest.strDate === meal.strDate && guest.strMeal === meal.key;

  document.getElementById("couponMeal").textContent = meal.label;
  document.getElementById("couponTime").textContent = `${meal.strDate === isoDate(0) ? "Today" : "Tomorrow"} · ${meal.time}`;
  document.getElementById("couponDish").textContent = dishes.slice(0, 2).join(" • ");
  document.getElementById("couponSerial").textContent = `NO. ${meal.key.slice(0, 3).toUpperCase()}-${String(Math.abs(meal.dt.getHours() * 60 + meal.dt.getMinutes())).padStart(4, "0")}`;

  const elState = document.getElementById("couponState");
  elState.textContent = blnSkipped ? "◉ Skipping" : "◉ Eating";
  elState.classList.toggle("is-skipping", blnSkipped);

  const chk = document.getElementById("couponToggle");
  chk.checked = blnSkipped;
  chk.onchange = () => {
    const guestNow = { strDate: meal.strDate, strMeal: meal.key, skipped: chk.checked };
    saveStore(KEYS.guest, guestNow);
    const st = document.getElementById("couponState");
    st.textContent = guestNow.skipped ? "◉ Skipping" : "◉ Eating";
    st.classList.toggle("is-skipping", guestNow.skipped);
    // The memorable moment: the band's counter rolls up with your switch
    renderStats(true);
  };
}

/* ---------- 5. student.html ---------- */

// Show either the login card or the signed-in panel
function initStudentPage() {
  renderStudentView();
  initFeedbackForm();
  renderFeedbackList();
}

// Toggle between the auth card and the planner panel
function renderStudentView() {
  const me = loadStore(KEYS.me, null);
  const boxAuth = document.getElementById("authCard");
  const boxPanel = document.getElementById("studentPanel");
  if (!boxAuth || !boxPanel) return;

  boxAuth.hidden = !!me;
  boxPanel.hidden = !me;
  if (me) {
    document.getElementById("helloName").textContent = me.strName;
    document.getElementById("helloMeta").textContent = `Room ${me.strRoom} · ID ${me.strSid}`;
    renderPlanner();
    renderImpact();
  }
}

// Validate and save the student, then reveal the panel (inline errors only)
function initStudentForm() {
  const form = document.getElementById("studentForm");
  if (!form) return;

  // Show/hide the inline error for one field
  function setError(input, strMessage) {
    const field = input.closest(".field");
    field.classList.toggle("is-invalid", !!strMessage);
    field.querySelector(".field__error").textContent = strMessage || "";
    input.setAttribute("aria-invalid", strMessage ? "true" : "false");
    return !strMessage;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const inpName = form.strName;
    const inpRoom = form.strRoom;
    const inpSid = form.strSid;

    const blnNameOk = setError(inpName, inpName.value.trim().length < 2 ? "Please enter your full name (at least 2 characters)." : "");
    const blnRoomOk = setError(inpRoom, inpRoom.value.trim() === "" ? "Room number is required." : "");
    const strSid = inpSid.value.trim();
    const blnSidOk = setError(inpSid, /^\d{6}$/.test(strSid) ? "" : "Student ID must be exactly 6 digits (numbers only).");

    if (!(blnNameOk && blnRoomOk && blnSidOk)) return;

    // Build a fresh plan (7 days of "eat") for a brand-new student
    const plan = {};
    for (let i = 0; i < 7; i++) {
      plan[isoDate(i)] = {};
      MEALS.forEach((m) => { plan[isoDate(i)][m.key] = "eat"; });
      plan[isoDate(i)].updates = 0;
    }
    saveStore(KEYS.me, { strName: inpName.value.trim(), strRoom: inpRoom.value.trim(), strSid, plan });
    renderStudentView();
  });

  // Sign out: forget this device's student record and return to the login card
  const btnSignOut = document.getElementById("btnSignOut");
  if (btnSignOut) {
    btnSignOut.addEventListener("click", () => {
      localStorage.removeItem(KEYS.me);
      renderStudentView();
    });
  }
}

// Write a short confirmation into the planner's live status region
function announcePlan(strMessage) {
  const elStatus = document.getElementById("planStatus");
  if (elStatus) elStatus.textContent = strMessage;
}

// Is this meal inside the 3-hour cutoff (or already served)?
function isLocked(strDate, strMeal) {
  const meal = MEALS.find((m) => m.key === strMeal);
  const dt = new Date(`${strDate}T${meal.time}:00`);
  return dt.getTime() <= Date.now() + CUTOFF_MS;
}

// Draw the 7-day x 4-meal planner grid
function renderPlanner() {
  const grid = document.getElementById("planner");
  if (!grid) return;
  const me = loadStore(KEYS.me, null);
  if (!me) return;

  let html = `<div class="planner__corner"></div>` +
    MEALS.map((m) => `<div class="planner__head">${m.label} ${m.time}</div>`).join("");

  for (let i = 0; i < 7; i++) {
    const strDate = isoDate(i);
    const blnToday = i === 0;
    html += `
      <div class="planner__day ${blnToday ? "is-today" : ""}">
        <span class="planner__day-name">${blnToday ? "Today" : new Date(strDate + "T00:00:00").toLocaleDateString("en-IN", { weekday: "long" })}</span>
        <span class="planner__day-date">${prettyDate(strDate)}</span>
        <button class="btn btn--ghost btn--sm" data-skip-day="${strDate}">Skip all meals</button>
      </div>`;

    MEALS.forEach((m) => {
      const strStatus = getStatus(me, strDate, m.key);
      const blnLocked = isLocked(strDate, m.key);
      const blnSkip = strStatus === "skip";
      html += `
        <div class="cell ${blnSkip ? "is-skip" : ""} ${blnLocked ? "is-locked" : ""}" data-cell="${strDate}-${m.key}">
          <span class="cell__meal">${m.icon} ${m.label}</span>
          <label class="switch">
            <input type="checkbox" ${blnSkip ? "checked" : ""} ${blnLocked ? "disabled" : ""}
                   data-date="${strDate}" data-meal="${m.key}"
                   aria-label="${m.label} on ${prettyDate(strDate)} — ${blnSkip ? "skipping" : "eating"}">
            <span class="switch__track"></span>
          </label>
          <span class="cell__status">${blnLocked ? "🔒 Locked" : blnSkip ? "Skipping" : "Eating"}</span>
        </div>`;
    });
  }
  grid.innerHTML = html;
}

// Wire up every toggle, "skip all meals" button and the reset button
function initPlannerActions() {
  const grid = document.getElementById("planner");
  if (!grid) return;

  // Toggle one meal, then redraw the grid and confirm the save
  grid.addEventListener("change", (e) => {
    const chk = e.target.closest("input[type=checkbox][data-meal]");
    if (!chk || chk.disabled) return;
    const strDate = chk.dataset.date;
    const strMeal = chk.dataset.meal;
    const strStatus = chk.checked ? "skip" : "eat";
    const strLabel = (MEALS.find((m) => m.key === strMeal) || {}).label || strMeal;

    updateMeal(strDate, strMeal, strStatus);
    renderPlanner();
    renderImpact();
    announcePlan(`${strStatus === "skip" ? "Skipping" : "Eating"} ${strLabel} on ${prettyDate(strDate)} — saved on this device.`);
  });

  // Skip every meal of one day
  grid.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-skip-day]");
    if (!btn) return;
    const strDate = btn.dataset.skipDay;
    MEALS.forEach((m) => { if (!isLocked(strDate, m.key)) updateMeal(strDate, m.key, "skip"); });
    renderPlanner();
    renderImpact();
  });

  // Reset the whole week back to "eating"
  const btnReset = document.getElementById("btnResetWeek");
  if (btnReset) {
    btnReset.addEventListener("click", () => {
      const me = loadStore(KEYS.me, null);
      if (!me) return;
      for (let i = 0; i < 7; i++) {
        const strDate = isoDate(i);
        MEALS.forEach((m) => { if (!isLocked(strDate, m.key)) updateMeal(strDate, m.key, "eat"); });
      }
      renderPlanner();
      renderImpact();
    });
  }
}

// Persist one meal choice and bump the day's "update" counter (feeds the streak)
function updateMeal(strDate, strMeal, strStatus) {
  const me = loadStore(KEYS.me, null);
  if (!me) return;
  if (!me.plan[strDate]) {
    me.plan[strDate] = {};
    MEALS.forEach((m) => { me.plan[strDate][m.key] = "eat"; });
    me.plan[strDate].updates = 0;
  }
  me.plan[strDate][strMeal] = strStatus;
  me.plan[strDate].updates = (me.plan[strDate].updates || 0) + 1;
  saveStore(KEYS.me, me);
}

// Personal impact: skips, kg saved, rupees saved and the update streak
function renderImpact() {
  const me = loadStore(KEYS.me, null);
  if (!me) return;
  const settings = loadStore(KEYS.settings, DEFAULT_SETTINGS);

  let intSkips = 0;
  Object.keys(me.plan).forEach((strDate) => {
    MEALS.forEach((m) => { if (me.plan[strDate][m.key] === "skip") intSkips++; });
  });

  // Streak: consecutive days (ending today) with at least one meal update
  let intStreak = 0;
  for (let i = 0; i < 60; i++) {
    const day = me.plan[isoDate(-i)];
    if (day && (day.updates || 0) > 0) intStreak++;
    else if (i === 0) continue; // today may still be untouched
    else break;
  }

  document.getElementById("impSkips").firstChild.nodeValue = formatNumber(intSkips);
  document.getElementById("impKg").firstChild.nodeValue = (Math.round((intSkips * settings.gPerPlate) / 100) / 10).toFixed(1);
  document.getElementById("impRupees").firstChild.nodeValue = formatNumber(intSkips * settings.costPerPlate);
  document.getElementById("impStreak").firstChild.nodeValue = intStreak;
}

/* ---------- 5b. Feedback form (stars + comment) ---------- */

// Build the 1-5 star radio group once and handle submission
function initFeedbackForm() {
  const form = document.getElementById("feedbackForm");
  if (!form) return;

  const boxStars = document.getElementById("starGroup");
  // Render stars right-to-left so the nth star selects correctly
  boxStars.innerHTML = [5, 4, 3, 2, 1].map((n) => `
    <input type="radio" name="rating" id="star${n}" value="${n}" ${n === 5 ? "checked" : ""}>
    <label for="star${n}" title="${n} out of 5">★<span class="visually-hidden">${n} star${n > 1 ? "s" : ""}</span></label>`).join("");

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const me = loadStore(KEYS.me, null);
    const strComment = form.comment.value.trim();
    const elError = document.getElementById("feedbackError");
    const elStatus = document.getElementById("feedbackStatus");

    if (!me) {
      elStatus.textContent = "Please sign in with your name and room number first.";
      elStatus.classList.add("is-error");
      return;
    }
    if (strComment.length < 3) {
      elError.textContent = "Please write at least a few words about the meal.";
      elError.style.display = "block";
      form.comment.closest(".field").classList.add("is-invalid");
      return;
    }
    elError.style.display = "none";
    form.comment.closest(".field").classList.remove("is-invalid");

    const arrFeedback = loadStore(KEYS.feedback, []);
    arrFeedback.unshift({
      strName: me.strName,
      strRoom: me.strRoom,
      strMeal: form.meal.value,
      intRating: Number(form.rating.value),
      strComment,
      ts: stampNow()
    });
    saveStore(KEYS.feedback, arrFeedback);
    form.reset();
    document.getElementById("star5").checked = true;
    elStatus.textContent = "Thanks — your feedback was saved on this device.";
    elStatus.classList.remove("is-error");
    renderFeedbackList();
  });
}

// List all saved feedback, newest first, with an empty state
function renderFeedbackList() {
  const list = document.getElementById("feedbackList");
  if (!list) return;
  const arrFeedback = loadStore(KEYS.feedback, []);

  if (!arrFeedback.length) {
    list.innerHTML = `<li class="empty"><strong>No feedback yet</strong>Be the first to rate today's meal.</li>`;
    return;
  }

  list.innerHTML = arrFeedback.map((f) => {
    const strStars = [1, 2, 3, 4, 5]
      .map((n) => `<span class="${n <= f.intRating ? "" : "off"}">★</span>`).join("");
    const strMealLabel = (MEALS.find((m) => m.key === f.strMeal) || { label: f.strMeal }).label;
    return `
      <li class="feedback-item">
        <div class="feedback-item__top">
          <span>${f.strName} · Room ${f.strRoom} · ${strMealLabel}</span>
          <span class="feedback-item__stars" aria-label="${f.intRating} out of 5">${strStars}</span>
        </div>
        <p>${escapeHtml(f.strComment)}</p>
        <time>${new Date(f.ts).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time>
      </li>`;
  }).join("");
}

// Escape user text before injecting it into innerHTML
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ---------- 6. staff.html ---------- */

// Password gate ("mess123") remembered for the browser session
function initStaffGate() {
  const form = document.getElementById("gateForm");
  const boxGate = document.getElementById("gateCard");
  const boxDash = document.getElementById("dashboard");
  if (!form) return;

  const blnAuthed = sessionStorage.getItem(KEYS.staffAuth) === "yes";
  boxGate.hidden = blnAuthed;
  boxDash.hidden = !blnAuthed;
  if (blnAuthed) initDashboard();

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const strPass = form.password.value.trim();
    const elStatus = document.getElementById("gateStatus");
    const field = form.password.closest(".field");
    if (strPass !== "mess123") {
      field.classList.add("is-invalid");
      field.querySelector(".field__error").textContent = "Wrong password. Demo password is mess123.";
      elStatus.textContent = "";
      elStatus.classList.add("is-error");
      return;
    }
    field.classList.remove("is-invalid");
    field.querySelector(".field__error").textContent = "";
    elStatus.classList.remove("is-error");
    elStatus.textContent = "Access granted — loading dashboard…";
    sessionStorage.setItem(KEYS.staffAuth, "yes");
    boxGate.hidden = true;
    boxDash.hidden = false;
    initDashboard();
  });
}

// One-time wiring for everything inside the dashboard
function initDashboard() {
  const inpDate = document.getElementById("staffDate");
  const selMeal = document.getElementById("staffMeal");
  if (!inpDate) return;
  if (!inpDate.value) inpDate.value = isoDate(0);

  inpDate.addEventListener("change", () => { renderHeadcount(); renderTable(); });
  selMeal.addEventListener("change", () => { renderHeadcount(); renderChart(); renderTable(); });

  // Search + "skipping only" filter
  document.getElementById("searchName").addEventListener("input", renderTable);
  document.getElementById("onlySkipping").addEventListener("change", renderTable);

  // Waste-saving calculator
  const inpG = document.getElementById("gPerPlate");
  const inpCost = document.getElementById("costPerPlate");
  const settings = loadStore(KEYS.settings, DEFAULT_SETTINGS);
  inpG.value = settings.gPerPlate;
  inpCost.value = settings.costPerPlate;
  const recalc = () => {
    const g = Math.max(1, Number(inpG.value) || DEFAULT_SETTINGS.gPerPlate);
    const c = Math.max(0, Number(inpCost.value) || DEFAULT_SETTINGS.costPerPlate);
    saveStore(KEYS.settings, { gPerPlate: g, costPerPlate: c });
    renderSavings();
    renderImpact(); // the student panel reads the same settings
  };
  inpG.addEventListener("input", recalc);
  inpCost.addEventListener("input", recalc);

  // Menu editor
  document.getElementById("menuForm").addEventListener("submit", saveMenuForDate);
  document.getElementById("menuDate").value = inpDate.value;
  document.getElementById("menuDate").addEventListener("change", (e) => loadMenuIntoForm(e.target.value));

  // Report download + demo reset
  document.getElementById("btnReport").addEventListener("click", downloadReport);
  document.getElementById("btnResetDemo").addEventListener("click", resetDemoData);

  loadMenuIntoForm(document.getElementById("menuDate").value);
  renderHeadcount();
  renderChart();
  renderSavings();
  renderTable();
}

// Big cards: registered / skipping / eating / what to cook (x1.1)
function renderHeadcount() {
  const strDate = document.getElementById("staffDate").value || isoDate(0);
  const strMeal = document.getElementById("staffMeal").value;
  const arrRoster = getRoster();
  const intTotal = arrRoster.length;
  const intSkip = countSkipping(strDate, strMeal);
  const intEat = intTotal - intSkip;
  const intCook = Math.ceil(intEat * COOK_BUFFER);

  document.getElementById("cardTotal").firstChild.nodeValue = formatNumber(intTotal);
  document.getElementById("cardSkip").firstChild.nodeValue = formatNumber(intSkip);
  document.getElementById("cardEat").firstChild.nodeValue = formatNumber(intEat);
  document.getElementById("cardCook").firstChild.nodeValue = formatNumber(intCook);

  const strMealLabel = (MEALS.find((m) => m.key === strMeal) || MEALS[0]).label;
  document.getElementById("headcountNote").textContent =
    `${strMealLabel} on ${prettyDate(strDate)} · ${intSkip} skipping, ${intEat} eating · cook ${intCook} plates (eating × ${COOK_BUFFER})`;
}

// CSS bar chart: meals skipped on the selected meal over the last 7 days
function renderChart() {
  const chart = document.getElementById("chart");
  if (!chart) return;
  const strMeal = document.getElementById("staffMeal").value;
  const arrData = [];
  for (let i = 6; i >= 0; i--) {
    const strDate = isoDate(-i);
    arrData.push({ strDate, intSkips: countSkipping(strDate, strMeal) });
  }
  const intMax = Math.max(...arrData.map((d) => d.intSkips), 1);
  const intPeak = Math.max(...arrData.map((d) => d.intSkips));

  chart.innerHTML = arrData.map((d) => {
    const intH = Math.round((d.intSkips / intMax) * 100);
    const blnPeak = d.intSkips === intPeak && intPeak > 0;
    return `
      <div class="chart__col ${blnPeak ? "is-peak" : ""}">
        <span class="chart__value">${d.intSkips}</span>
        <div class="chart__track">
          <div class="chart__bar" style="height:0%" data-h="${intH}"></div>
        </div>
        <span class="chart__day">${new Date(d.strDate + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short" })}<br>${d.strDate.slice(8)}</span>
      </div>`;
  }).join("");

  // Animate heights on the next frame so the CSS transition runs
  requestAnimationFrame(() => {
    chart.querySelectorAll(".chart__bar").forEach((bar) => { bar.style.height = bar.dataset.h + "%"; });
  });

  const elNote = document.getElementById("chartNote");
  if (elNote) {
    const strLabel = (MEALS.find((m) => m.key === strMeal) || MEALS[0]).label;
    elNote.textContent = `${strLabel} — meals skipped, last 7 days (peak ${intPeak})`;
  }
}

// Week / month totals from the plate-economics inputs
function renderSavings() {
  const settings = loadStore(KEYS.settings, DEFAULT_SETTINGS);
  const intWeek = countSkipsForRange(7);
  const intMonth = countSkipsForRange(30);

  document.getElementById("saveWeekKg").firstChild.nodeValue = ((intWeek * settings.gPerPlate) / 1000).toFixed(1);
  document.getElementById("saveWeekRs").firstChild.nodeValue = formatNumber(intWeek * settings.costPerPlate);
  document.getElementById("saveMonthKg").firstChild.nodeValue = ((intMonth * settings.gPerPlate) / 1000).toFixed(1);
  document.getElementById("saveMonthRs").firstChild.nodeValue = formatNumber(intMonth * settings.costPerPlate);
  document.getElementById("saveNote").textContent =
    `${intWeek} plates skipped this week · ${intMonth} this month · ${settings.gPerPlate} g & ₹${settings.costPerPlate} per plate`;
}

// All student responses for the chosen date + meal, searchable/filterable
function renderTable() {
  const tbody = document.getElementById("respBody");
  if (!tbody) return;
  const strDate = document.getElementById("staffDate").value || isoDate(0);
  const strMeal = document.getElementById("staffMeal").value;
  const strQuery = document.getElementById("searchName").value.trim().toLowerCase();
  const blnOnlySkip = document.getElementById("onlySkipping").checked;

  let arrRows = getRoster().map((p) => ({
    ...p,
    strStatus: getStatus(p, strDate, strMeal)
  }));

  if (strQuery) {
    arrRows = arrRows.filter((p) =>
      p.strName.toLowerCase().includes(strQuery) || p.strRoom.toLowerCase().includes(strQuery));
  }
  if (blnOnlySkip) arrRows = arrRows.filter((p) => p.strStatus === "skip");

  document.getElementById("respCount").textContent =
    `${arrRows.length} response${arrRows.length === 1 ? "" : "s"}`;

  if (!arrRows.length) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty"><strong>No responses yet</strong>
      Nobody matches this search or filter. Clear it to see the full list.</div></td></tr>`;
    return;
  }

  tbody.innerHTML = arrRows.map((p, i) => `
    <tr>
      <td class="num">${i + 1}</td>
      <td>${escapeHtml(p.strName)}${p.isSelf ? ' <span class="pill pill--eat">you</span>' : ""}</td>
      <td class="num">${escapeHtml(p.strRoom)}</td>
      <td class="num">${escapeHtml(p.strSid)}</td>
      <td><span class="pill ${p.strStatus === "skip" ? "pill--skip" : "pill--eat"}">${p.strStatus === "skip" ? "Skipping" : "Eating"}</span></td>
    </tr>`).join("");
}

// Write the edited menu back to localStorage so Home picks it up
function saveMenuForDate(e) {
  e.preventDefault();
  const strDate = document.getElementById("menuDate").value;
  const menu = loadStore(KEYS.menu, {});
  const form = document.getElementById("menuForm");

  const next = { ...(menu[strDate] || DEFAULT_MENU) };
  MEALS.forEach((m) => {
    const strValue = form[m.key].value.trim();
    if (strValue) next[m.key] = strValue.split(",").map((s) => s.trim()).filter(Boolean);
  });
  menu[strDate] = next;
  saveStore(KEYS.menu, menu);

  const elStatus = document.getElementById("menuStatus");
  elStatus.textContent = `Menu for ${prettyDate(strDate)} saved — it now appears on the Home page.`;
  elStatus.classList.remove("is-error");
}

// Fill the menu editor with whatever is stored for that date
function loadMenuIntoForm(strDate) {
  const form = document.getElementById("menuForm");
  if (!form || !strDate) return;
  const menu = loadStore(KEYS.menu, {});
  const dayMenu = menu[strDate] || DEFAULT_MENU;
  MEALS.forEach((m) => { form[m.key].value = (dayMenu[m.key] || []).join(", "); });
  const elStatus = document.getElementById("menuStatus");
  if (elStatus) elStatus.textContent = "";
}

// Build and download a CSV report of the selected day's headcount
function downloadReport() {
  const strDate = document.getElementById("staffDate").value || isoDate(0);
  const arrLines = [
    "MessMate daily report — PCCOE Boys Hostel Mess, Pune",
    `Date,${strDate}`,
    `Generated,${new Date().toLocaleString("en-IN")}`,
    "",
    "Meal,Registered,Skipping,Eating,Cook quantity (x1.1)"
  ];

  MEALS.forEach((m) => {
    const intTotal = getRoster().length;
    const intSkip = countSkipping(strDate, m.key);
    const intEat = intTotal - intSkip;
    arrLines.push(`${m.label},${intTotal},${intSkip},${intEat},${Math.ceil(intEat * COOK_BUFFER)}`);
  });

  const strMeal = document.getElementById("staffMeal").value;
  arrLines.push("", "Student responses for selected meal");
  arrLines.push(`Name,Room,Student ID,Status`);
  getRoster().forEach((p) => {
    arrLines.push(`${p.strName},${p.strRoom},${p.strSid},${getStatus(p, strDate, strMeal)}`);
  });

  const blob = new Blob([arrLines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `messmate-report-${strDate}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  const elStatus = document.getElementById("reportStatus");
  elStatus.textContent = `messmate-report-${strDate}.csv downloaded.`;
}

// Two-click inline confirmation (never alert) that reseeds the demo batch
function resetDemoData() {
  const btn = document.getElementById("btnResetDemo");
  const elStatus = document.getElementById("resetStatus");
  if (btn.dataset.confirm !== "yes") {
    btn.dataset.confirm = "yes";
    btn.textContent = "Click again to confirm reset";
    elStatus.textContent = "This replaces all 20 demo students with fresh random plans.";
    elStatus.classList.add("is-error");
    return;
  }
  seedStudents();
  seedMenu();
  btn.dataset.confirm = "";
  btn.textContent = "Reset demo data";
  elStatus.classList.remove("is-error");
  elStatus.textContent = "Demo data reset — 20 fresh student plans loaded.";
  renderHeadcount();
  renderChart();
  renderSavings();
  renderTable();
  renderMenuCards();
}

/* ---------- 7. about.html: contact form ---------- */

// Validate the suggestion form and store the message (inline errors only)
function initContactForm() {
  const form = document.getElementById("contactForm");
  if (!form) return;

  function setError(input, strMessage) {
    const field = input.closest(".field");
    field.classList.toggle("is-invalid", !!strMessage);
    field.querySelector(".field__error").textContent = strMessage || "";
    return !strMessage;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const inpName = form.cName;
    const inpEmail = form.cEmail;
    const inpMsg = form.cMessage;
    const strEmail = inpEmail.value.trim();

    const blnNameOk = setError(inpName, inpName.value.trim().length < 2 ? "Please tell us your name." : "");
    const blnEmailOk = setError(inpEmail,
      /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(strEmail) ? "" : "Enter a valid email address, e.g. name@college.ac.in");
    const blnMsgOk = setError(inpMsg, inpMsg.value.trim().length < 10 ? "Please write at least 10 characters." : "");

    if (!(blnNameOk && blnEmailOk && blnMsgOk)) return;

    const arrContact = loadStore(KEYS.contact, []);
    arrContact.unshift({ strName: inpName.value.trim(), strEmail, strMsg: inpMsg.value.trim(), ts: stampNow() });
    saveStore(KEYS.contact, arrContact);

    const elStatus = document.getElementById("contactStatus");
    elStatus.textContent = `Thank you, ${inpName.value.trim()}! Your suggestion is saved locally (${arrContact.length} total).`;
    elStatus.classList.remove("is-error");
    form.reset();
  });
}

/* ---------- 8. Boot ---------- */

// Run the shared UI everywhere, then the logic for the current page
document.addEventListener("DOMContentLoaded", () => {
  ensureSeedData();
  initTheme();
  initNav();

  switch (document.body.dataset.page) {
    case "home":
      renderMenuCards();
      renderHeroCoupon();
      // The stats band starts at 0 and rolls up when it scrolls into view
      watchCounters();
      break;
    case "student":
      initStudentForm();
      initPlannerActions();
      initStudentPage();
      break;
    case "staff":
      initStaffGate();
      break;
    case "about":
      initContactForm();
      break;
  }
});
