// MessMate - one script for all four pages.
// <body data-page="..."> tells the script which page it is on.

// ---------- 1. Constants and variables ----------
const STAFF_PASSWORD = "mess123"; // password for the staff page
const CUTOFF_HOURS = 3; // a meal cannot be changed in the last 3 hours before it
const COOK_BUFFER = 1.1; // cook 10% extra plates to be safe

// Names used to save data in the browser
const KEY_STUDENTS = "messmate-students";
const KEY_ME = "messmate-me"; // only the ID of the signed-in student
const KEY_MENU = "messmate-menu";
const KEY_FEEDBACK = "messmate-feedback";
const KEY_CONTACT = "messmate-contact";
const KEY_SETTINGS = "messmate-settings";
const KEY_STAFF = "messmate-staff"; // saved in sessionStorage, not localStorage

// The four meals of the day
const MEALS = [
  { key: "breakfast", label: "Breakfast", time: "07:30", icon: "🥣" },
  { key: "lunch", label: "Lunch", time: "13:00", icon: "🍛" },
  { key: "snacks", label: "Snacks", time: "17:00", icon: "🍵" },
  { key: "dinner", label: "Dinner", time: "20:30", icon: "🍽️" }
];

// Sample menu, used for every day the staff has not edited
const DEFAULT_MENU = {
  breakfast: ["Kanda Poha", "Masala Omelette", "Milk & Filter Coffee"],
  lunch: ["Veg Pulao", "Dal Tadka", "Mix Veg Sabzi", "Curd & Salad"],
  snacks: ["Fried Samosa", "Masala Chai", "Boiled Eggs (2)"],
  dinner: ["Paneer Butter Masala", "Tawa Roti (4)", "Jeera Rice", "Kheer"]
};

// Grams of food in one plate and its cost in rupees
const DEFAULT_SETTINGS = { gPerPlate: 350, costPerPlate: 80 };

// Home page coupon switch (not saved, it is forgotten when the page closes)
let couponSkipping = false;
let couponDate = "";

// Staff "Clear all data" button: true after the first click
let waitingForConfirm = false;

// ---------- 2. Saving and reading data ----------

// Read a value from localStorage. Give back "fallback" if nothing is saved yet.
function getData(key, fallback) {
  const text = localStorage.getItem(key);
  if (text === null) return fallback;
  // JSON.parse turns the saved text back into an array or object
  return JSON.parse(text);
}

// Save a value in localStorage (JSON.stringify turns it into text)
function saveData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// ---------- 3. Small helpers ----------

// Date as YYYY-MM-DD. offset 0 = today, 1 = tomorrow, -1 = yesterday.
function getDate(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  // getMonth() counts from 0, so add 1. padStart turns "5" into "05".
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + month + "-" + day;
}

// Date as text, for example "Mon, 12 Jan"
function prettyDate(dateText) {
  const d = new Date(dateText + "T00:00:00");
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

// Weekday name of a date. style is "long" (Monday) or "short" (Mon).
function dayName(dateText, style) {
  const d = new Date(dateText + "T00:00:00");
  return d.toLocaleDateString("en-IN", { weekday: style });
}

// Find one meal object (label, time, icon) from its key
function findMeal(mealKey) {
  for (let i = 0; i < MEALS.length; i++) {
    if (MEALS[i].key === mealKey) return MEALS[i];
  }
  return MEALS[0];
}

// Make user text safe before it is put inside innerHTML
function escapeHtml(text) {
  let safe = String(text);
  safe = safe.replace(/&/g, "&amp;");
  safe = safe.replace(/</g, "&lt;");
  safe = safe.replace(/>/g, "&gt;");
  return safe.replace(/"/g, "&quot;");
}

// Put text into the element with this id
function setText(id, text) {
  document.getElementById(id).textContent = text;
}

// Show (or clear) the red error text under a form field.
// Returns true when the field is fine, which means the message is empty.
function setError(input, message) {
  const field = input.closest(".field");
  field.querySelector(".field__error").textContent = message;
  if (message === "") {
    field.classList.remove("is-invalid");
    return true;
  }
  field.classList.add("is-invalid");
  return false;
}

// ---------- 4. Students, meal plans and counting ----------

// The list of every student who has signed in
function getStudents() {
  return getData(KEY_STUDENTS, []);
}

// Look for a student in a list by 6-digit ID. Gives null if not found.
function findStudent(list, sid) {
  for (let i = 0; i < list.length; i++) {
    if (list[i].strSid === sid) return list[i];
  }
  return null;
}

// The signed-in student, or null if nobody is signed in
function getMe() {
  return findStudent(getStudents(), getData(KEY_ME, ""));
}

// One day of meals with every meal set to "eat". "updates" counts the changes.
function makeDay() {
  const day = { updates: 0 };
  MEALS.forEach((meal) => {
    day[meal.key] = "eat";
  });
  return day;
}

// A new plan for today and the next 6 days
function makePlan() {
  const plan = {};
  for (let i = 0; i < 7; i++) {
    plan[getDate(i)] = makeDay();
  }
  return plan;
}

// "eat" or "skip" for one student, one date and one meal
function getStatus(student, date, mealKey) {
  const day = student.plan[date];
  // A day that was never saved counts as "eat"
  if (day === undefined) return "eat";
  if (day[mealKey] === "skip") return "skip";
  return "eat";
}

// Change one meal of the signed-in student and save it inside the students list
function changeMeal(date, mealKey, status) {
  const list = getStudents();
  const me = findStudent(list, getData(KEY_ME, ""));
  if (me === null) return;
  if (me.plan[date] === undefined) me.plan[date] = makeDay();
  me.plan[date][mealKey] = status;
  me.plan[date].updates = me.plan[date].updates + 1;
  // "me" is an item inside "list", so saving the list saves the change
  saveData(KEY_STUDENTS, list);
}

// Is this meal inside the 3-hour cutoff (or already served)?
function isLocked(date, mealKey) {
  const mealTime = new Date(date + "T" + findMeal(mealKey).time + ":00");
  return mealTime.getTime() <= Date.now() + CUTOFF_HOURS * 60 * 60 * 1000;
}

// How many students skip this meal on this date
function countSkipping(date, mealKey) {
  const list = getStudents();
  let count = 0;
  for (let i = 0; i < list.length; i++) {
    if (getStatus(list[i], date, mealKey) === "skip") count++;
  }
  return count;
}

// All skipped meals (breakfast + lunch + snacks + dinner) in the last "days" days, ending today
function countSkipsInDays(days) {
  let total = 0;
  for (let i = 0; i < days; i++) {
    MEALS.forEach((meal) => {
      total = total + countSkipping(getDate(-i), meal.key);
    });
  }
  return total;
}

// ---------- 5. Parts shared by every page ----------

// Hamburger menu, highlight of the current page link, and the footer year
function initNav() {
  const links = document.getElementById("navLinks");
  // Open or close the menu on small screens
  document.getElementById("btnBurger").addEventListener("click", () => {
    links.classList.toggle("is-open");
  });
  document.querySelectorAll(".nav__link").forEach((link) => {
    if (link.dataset.page === document.body.dataset.page) link.classList.add("is-active");
  });
  setText("year", new Date().getFullYear());
}

// ---------- 6. Home page (index.html) ----------

// Today's menu is the one saved by the staff, or the sample menu
function getMenuForDate(date) {
  const menu = getData(KEY_MENU, {});
  if (menu[date] === undefined) return DEFAULT_MENU;
  return menu[date];
}

// Show today's menu as four cards
function showMenuCards() {
  const todayMenu = getMenuForDate(getDate(0));
  let html = "";
  MEALS.forEach((meal) => {
    let items = "";
    todayMenu[meal.key].forEach((dish) => {
      items += "<li>" + escapeHtml(dish) + "</li>";
    });
    html += `<article class="menu-card"><div class="menu-card__head"><span class="menu-card__icon">${meal.icon}</span>`;
    html += `<span class="menu-card__time">${meal.time} IST</span></div><h3>${meal.label}</h3><ul>${items}</ul></article>`;
  });
  document.getElementById("menuGrid").innerHTML = html;
  setText("menuDate", prettyDate(getDate(0)));
}

// Find the next meal that has not started yet (after dinner: tomorrow's breakfast)
function nextMeal() {
  for (let i = 0; i < MEALS.length; i++) {
    const start = new Date(getDate(0) + "T" + MEALS[i].time + ":00");
    if (start > new Date()) return { meal: MEALS[i], date: getDate(0) };
  }
  return { meal: MEALS[0], date: getDate(1) };
}

// Fill the coupon with the next meal and make its switch work
function showCoupon() {
  const next = nextMeal();
  const dishes = getMenuForDate(next.date)[next.meal.key];
  let when = "Tomorrow";
  if (next.date === getDate(0)) when = "Today";
  setText("couponMeal", next.meal.label);
  setText("couponTime", when + " · " + next.meal.time);
  setText("couponDish", dishes.slice(0, 2).join(" • ")); // first two dishes
  couponDate = next.date;
  document.getElementById("couponToggle").addEventListener("change", handleCouponSwitch);
}

// The coupon switch was clicked: change the text and update the numbers below
function handleCouponSwitch(event) {
  couponSkipping = event.target.checked;
  const state = document.getElementById("couponState");
  if (couponSkipping) {
    state.textContent = "◉ Skipping";
    state.classList.add("is-skipping");
  } else {
    state.textContent = "◉ Eating";
    state.classList.remove("is-skipping");
  }
  showStats();
}

// Show today's skipped meals, food saved (kg) and money saved
function showStats() {
  const settings = getData(KEY_SETTINGS, DEFAULT_SETTINGS);
  let skips = countSkipsInDays(1);
  // The coupon switch counts as one more student skipping
  if (couponSkipping && couponDate === getDate(0)) skips = skips + 1;
  setText("statSkips", skips);
  setText("statKg", ((skips * settings.gPerPlate) / 1000).toFixed(1));
  setText("statRupees", skips * settings.costPerPlate);
}

// ---------- 7. Student page (student.html) ----------

// Show the sign-in card or the planner, depending on who is signed in
function showStudentView() {
  const me = getMe();
  document.getElementById("authCard").hidden = me !== null;
  document.getElementById("studentPanel").hidden = me === null;
  if (me === null) return;
  setText("helloName", me.strName);
  setText("helloMeta", "Room " + me.strRoom + " · ID " + me.strSid);
  showPlanner();
  showImpact();
}

// Check the sign-in form. If every field is fine, sign the student in.
function handleSignIn(event) {
  event.preventDefault(); // stop the page from reloading
  const form = event.target;
  const name = form.strName.value.trim();
  const room = form.strRoom.value.trim();
  const sid = form.strSid.value.trim();
  let nameMessage = "";
  let roomMessage = "";
  let sidMessage = "";
  if (name.length < 2) nameMessage = "Please enter your full name (at least 2 characters).";
  if (room === "") roomMessage = "Room number is required.";
  // ^\d{6}$ means: exactly 6 digits and nothing else
  if (!/^\d{6}$/.test(sid)) sidMessage = "Student ID must be exactly 6 digits (numbers only).";
  // Run all three checks so every wrong field shows its message
  const nameOk = setError(form.strName, nameMessage);
  const roomOk = setError(form.strRoom, roomMessage);
  const sidOk = setError(form.strSid, sidMessage);
  if (nameOk && roomOk && sidOk) signIn(name, room, sid);
}

// A new ID is added to the students list. An old ID is simply loaded.
function signIn(name, room, sid) {
  const list = getStudents();
  if (findStudent(list, sid) === null) {
    list.push({ strName: name, strRoom: room, strSid: sid, plan: makePlan() });
    saveData(KEY_STUDENTS, list);
  }
  saveData(KEY_ME, sid);
  showStudentView();
}

// Sign out: forget who is signed in, but keep the student in the list
function handleSignOut() {
  localStorage.removeItem(KEY_ME);
  showStudentView();
}

// Draw the planner: 7 days x 4 meals
function showPlanner() {
  const me = getMe();
  if (me === null) return;
  // Top row: an empty corner and the four meal names
  let html = '<div class="planner__corner"></div>';
  MEALS.forEach((meal) => {
    html += '<div class="planner__head">' + meal.label + " " + meal.time + "</div>";
  });
  // Then one row for each of the next 7 days
  for (let i = 0; i < 7; i++) {
    html += plannerDayBox(getDate(i), i === 0);
    MEALS.forEach((meal) => {
      html += plannerCell(me, getDate(i), meal);
    });
  }
  document.getElementById("planner").innerHTML = html;
}

// First box of a planner row: day name, date and the "Skip all meals" button
function plannerDayBox(date, isToday) {
  let boxClass = "planner__day";
  let name = dayName(date, "long");
  if (isToday) {
    boxClass += " is-today";
    name = "Today";
  }
  return `<div class="${boxClass}"><span class="planner__day-name">${name}</span>` +
    `<span class="planner__day-date">${prettyDate(date)}</span>` +
    `<button class="btn btn--ghost btn--sm" data-skip-day="${date}">Skip all meals</button></div>`;
}

// One meal box with its switch (switch on = skipping)
function plannerCell(student, date, meal) {
  let cellClass = "cell";
  let checked = "";
  let disabled = "";
  let statusText = "Eating";
  if (getStatus(student, date, meal.key) === "skip") {
    cellClass += " is-skip";
    checked = "checked";
    statusText = "Skipping";
  }
  // A locked meal cannot be changed
  if (isLocked(date, meal.key)) {
    cellClass += " is-locked";
    disabled = "disabled";
    statusText = "🔒 Locked";
  }
  return `<div class="${cellClass}"><span class="cell__meal">${meal.icon} ${meal.label}</span>` +
    `<label class="switch"><input type="checkbox" ${checked} ${disabled} data-date="${date}" data-meal="${meal.key}">` +
    `<span class="switch__track"></span></label><span class="cell__status">${statusText}</span></div>`;
}

// One listener on the whole planner catches every switch (event delegation)
function handlePlannerChange(event) {
  const box = event.target;
  if (box.dataset.meal === undefined) return; // not a meal switch
  let status = "eat";
  if (box.checked) status = "skip";
  changeMeal(box.dataset.date, box.dataset.meal, status);
  showPlanner();
  showImpact();
  setText("planStatus", findMeal(box.dataset.meal).label + " on " + prettyDate(box.dataset.date) + ": " + status + " saved.");
}

// The "Skip all meals" button of one day is also caught by the planner
function handlePlannerClick(event) {
  const date = event.target.dataset.skipDay;
  if (date === undefined) return;
  setDayMeals(date, "skip");
}

// Set every meal of one date that is not locked to "eat" or "skip", then redraw
function setDayMeals(date, status) {
  MEALS.forEach((meal) => {
    if (!isLocked(date, meal.key)) changeMeal(date, meal.key, status);
  });
  showPlanner();
  showImpact();
}

// "Reset week" button: set the next 7 days back to eating
function handleResetWeek() {
  for (let i = 0; i < 7; i++) {
    setDayMeals(getDate(i), "eat");
  }
}

// Show skipped meals, food saved, money saved and the update streak
function showImpact() {
  const me = getMe();
  if (me === null) return;
  const settings = getData(KEY_SETTINGS, DEFAULT_SETTINGS);
  let skips = 0;
  // "for in" visits every date saved in the plan
  for (const date in me.plan) {
    MEALS.forEach((meal) => {
      if (me.plan[date][meal.key] === "skip") skips++;
    });
  }
  setText("impSkips", skips);
  setText("impKg", ((skips * settings.gPerPlate) / 1000).toFixed(1));
  setText("impRupees", skips * settings.costPerPlate);
  setText("impStreak", countStreak(me));
}

// Streak = days in a row, up to today, on which the student changed a meal
function countStreak(student) {
  let streak = 0;
  for (let i = 0; i < 60; i++) {
    const day = student.plan[getDate(-i)];
    if (day !== undefined && day.updates > 0) {
      streak++;
    } else if (i > 0) {
      break; // today may still be untouched, any other empty day ends the streak
    }
  }
  return streak;
}

// Build the five stars. They are listed 5 to 1 because the CSS lights up the stars to the right.
function showStars() {
  let html = "";
  for (let n = 5; n >= 1; n--) {
    let checked = "";
    if (n === 5) checked = "checked";
    html += `<input type="radio" name="rating" id="star${n}" value="${n}" ${checked}>`;
    html += `<label for="star${n}" title="${n} out of 5">★</label>`;
  }
  document.getElementById("starGroup").innerHTML = html;
}

// Check the feedback form and save the feedback
function handleFeedback(event) {
  event.preventDefault();
  const form = event.target;
  const me = getMe();
  const status = document.getElementById("feedbackStatus");
  if (me === null) {
    status.textContent = "Please sign in with your name and room number first.";
    status.classList.add("is-error");
    return;
  }
  let message = "";
  if (form.comment.value.trim().length < 3) message = "Please write at least a few words about the meal.";
  if (!setError(form.comment, message)) return;
  const list = getData(KEY_FEEDBACK, []);
  // unshift puts the newest feedback at the top of the list
  list.unshift({
    strName: me.strName,
    strRoom: me.strRoom,
    strMeal: form.meal.value,
    intRating: Number(form.rating.value),
    strComment: form.comment.value.trim(),
    time: Date.now()
  });
  saveData(KEY_FEEDBACK, list);
  form.reset();
  status.textContent = "Thanks, your feedback was saved on this device.";
  status.classList.remove("is-error");
  showFeedbackList();
}

// Show all saved feedback, newest first
function showFeedbackList() {
  const list = getData(KEY_FEEDBACK, []);
  let html = "";
  if (list.length === 0) {
    html = '<li class="empty"><strong>No feedback yet</strong>Be the first to rate today\'s meal.</li>';
  }
  list.forEach((item) => {
    html += feedbackItem(item);
  });
  document.getElementById("feedbackList").innerHTML = html;
}

// HTML of one feedback entry, with its five stars (grey ones are "off")
function feedbackItem(item) {
  let stars = "";
  for (let n = 1; n <= 5; n++) {
    if (n <= item.intRating) stars += "<span>★</span>";
    else stars += '<span class="off">★</span>';
  }
  return `<li class="feedback-item"><div class="feedback-item__top">` +
    `<span>${escapeHtml(item.strName)} · Room ${escapeHtml(item.strRoom)} · ${findMeal(item.strMeal).label}</span>` +
    `<span class="feedback-item__stars">${stars}</span></div><p>${escapeHtml(item.strComment)}</p>` +
    `<time>${new Date(item.time).toLocaleString("en-IN")}</time></li>`;
}

// ---------- 8. Staff page (staff.html) ----------

// Check the password typed on the gate
function handleGate(event) {
  event.preventDefault();
  const form = event.target;
  let message = "";
  if (form.password.value.trim() !== STAFF_PASSWORD) message = "Wrong password. Demo password is " + STAFF_PASSWORD + ".";
  if (!setError(form.password, message)) return;
  sessionStorage.setItem(KEY_STAFF, "yes");
  unlockDashboard();
}

// Hide the password gate, show the dashboard and set it up
function unlockDashboard() {
  document.getElementById("gateCard").hidden = true;
  document.getElementById("dashboard").hidden = false;
  const settings = getData(KEY_SETTINGS, DEFAULT_SETTINGS);
  document.getElementById("staffDate").value = getDate(0);
  document.getElementById("menuDate").value = getDate(0);
  document.getElementById("gPerPlate").value = settings.gPerPlate;
  document.getElementById("costPerPlate").value = settings.costPerPlate;
  addDashboardListeners();
  loadMenuForm();
  showAllFigures();
  showSavings();
}

// Connect every dashboard control to its function
function addDashboardListeners() {
  document.getElementById("staffDate").addEventListener("change", showAllFigures);
  document.getElementById("staffMeal").addEventListener("change", showAllFigures);
  document.getElementById("searchName").addEventListener("input", showTable);
  document.getElementById("onlySkipping").addEventListener("change", showTable);
  document.getElementById("gPerPlate").addEventListener("input", handleSettings);
  document.getElementById("costPerPlate").addEventListener("input", handleSettings);
  document.getElementById("menuForm").addEventListener("submit", saveMenu);
  document.getElementById("menuDate").addEventListener("change", loadMenuForm);
  document.getElementById("btnReport").addEventListener("click", downloadReport);
  document.getElementById("btnClearAll").addEventListener("click", clearAllData);
}

// Redraw the headcount cards, the chart and the table
function showAllFigures() {
  showHeadcount();
  showChart();
  showTable();
}

// Cards: registered, skipping, eating and plates to cook
function showHeadcount() {
  const date = document.getElementById("staffDate").value;
  const mealKey = document.getElementById("staffMeal").value;
  const total = getStudents().length;
  const skipping = countSkipping(date, mealKey);
  const eating = total - skipping;
  const cook = Math.ceil(eating * COOK_BUFFER); // Math.ceil rounds up, so we never cook too little
  setText("cardTotal", total);
  setText("cardSkip", skipping);
  setText("cardEat", eating);
  setText("cardCook", cook);
  setText("headcountNote", findMeal(mealKey).label + " on " + prettyDate(date) + " · cook " + cook + " plates (eating × " + COOK_BUFFER + ")");
}

// Bar chart: meals skipped on each of the last 7 days
function showChart() {
  const mealKey = document.getElementById("staffMeal").value;
  const counts = [];
  let max = 0;
  // Oldest day first, today last
  for (let i = 6; i >= 0; i--) {
    const count = countSkipping(getDate(-i), mealKey);
    counts.push(count);
    if (count > max) max = count;
  }
  let html = "";
  for (let i = 0; i < counts.length; i++) {
    html += chartColumn(getDate(i - 6), counts[i], max);
  }
  document.getElementById("chart").innerHTML = html;
  setText("chartNote", findMeal(mealKey).label + ": meals skipped in the last 7 days");
}

// HTML of one bar. The tallest bar is 100% high, the others are in proportion.
function chartColumn(date, count, max) {
  let height = 0;
  let colClass = "chart__col";
  if (max > 0) height = Math.round((count / max) * 100);
  if (max > 0 && count === max) colClass += " is-peak"; // the highest bar gets another colour
  return `<div class="${colClass}"><span class="chart__value">${count}</span>` +
    `<div class="chart__track"><div class="chart__bar" style="height:${height}%"></div></div>` +
    `<span class="chart__day">${dayName(date, "short")}<br>${date.slice(8)}</span></div>`;
}

// The calculator inputs changed: save them and update the savings
function handleSettings() {
  let grams = Number(document.getElementById("gPerPlate").value);
  let cost = Number(document.getElementById("costPerPlate").value);
  // An empty or wrong number falls back to the default
  if (!grams || grams < 1) grams = DEFAULT_SETTINGS.gPerPlate;
  if (!cost || cost < 0) cost = DEFAULT_SETTINGS.costPerPlate;
  saveData(KEY_SETTINGS, { gPerPlate: grams, costPerPlate: cost });
  showSavings();
}

// Food (kg) and money saved this week and this month
function showSavings() {
  const settings = getData(KEY_SETTINGS, DEFAULT_SETTINGS);
  const week = countSkipsInDays(7);
  const month = countSkipsInDays(30);
  setText("saveWeekKg", ((week * settings.gPerPlate) / 1000).toFixed(1));
  setText("saveWeekRs", week * settings.costPerPlate);
  setText("saveMonthKg", ((month * settings.gPerPlate) / 1000).toFixed(1));
  setText("saveMonthRs", month * settings.costPerPlate);
  setText("saveNote", week + " plates skipped this week · " + month + " this month · " + settings.gPerPlate + " g and ₹" + settings.costPerPlate + " per plate");
}

// Table of students for the chosen date and meal, with search and "skipping only"
function showTable() {
  const date = document.getElementById("staffDate").value;
  const mealKey = document.getElementById("staffMeal").value;
  const search = document.getElementById("searchName").value.trim().toLowerCase();
  const onlySkipping = document.getElementById("onlySkipping").checked;
  const list = getStudents();
  let html = "";
  let shown = 0;
  list.forEach((student) => {
    const status = getStatus(student, date, mealKey);
    const text = (student.strName + " " + student.strRoom).toLowerCase();
    if (text.indexOf(search) === -1) return; // does not match the search
    if (onlySkipping && status !== "skip") return; // not skipping
    shown++;
    html += tableRow(shown, student, status);
  });
  if (list.length === 0) html = tableMessage("No students have signed in yet");
  else if (shown === 0) html = tableMessage("No student matches this search or filter");
  document.getElementById("respBody").innerHTML = html;
  setText("respCount", shown + " responses");
}

// One table row for one student
function tableRow(number, student, status) {
  let pillClass = "pill pill--eat";
  let pillText = "Eating";
  if (status === "skip") {
    pillClass = "pill pill--skip";
    pillText = "Skipping";
  }
  return `<tr><td class="num">${number}</td><td>${escapeHtml(student.strName)}</td>` +
    `<td class="num">${escapeHtml(student.strRoom)}</td><td class="num">${escapeHtml(student.strSid)}</td>` +
    `<td><span class="${pillClass}">${pillText}</span></td></tr>`;
}

// A table row that holds only a message (used when the table is empty)
function tableMessage(message) {
  return '<tr><td colspan="5"><div class="empty"><strong>' + message + "</strong></div></td></tr>";
}

// Put the saved menu of the chosen date into the four menu inputs
function loadMenuForm() {
  const dayMenu = getMenuForDate(document.getElementById("menuDate").value);
  const form = document.getElementById("menuForm");
  MEALS.forEach((meal) => {
    form[meal.key].value = dayMenu[meal.key].join(", ");
  });
  setText("menuStatus", "");
}

// Save the edited menu for one date (the home page shows it)
function saveMenu(event) {
  event.preventDefault();
  const form = event.target;
  const date = document.getElementById("menuDate").value;
  if (date === "") {
    setText("menuStatus", "Please choose a date first.");
    return;
  }
  const menu = getData(KEY_MENU, {});
  const dayMenu = {};
  MEALS.forEach((meal) => {
    dayMenu[meal.key] = splitDishes(form[meal.key].value, meal.key);
  });
  menu[date] = dayMenu;
  saveData(KEY_MENU, menu);
  setText("menuStatus", "Menu for " + prettyDate(date) + " saved. It now appears on the Home page.");
}

// Turn "Poha, Milk" into ["Poha", "Milk"]. If the text is empty, use the sample dishes.
function splitDishes(text, mealKey) {
  const dishes = [];
  text.split(",").forEach((part) => {
    if (part.trim() !== "") dishes.push(part.trim());
  });
  if (dishes.length === 0) return DEFAULT_MENU[mealKey];
  return dishes;
}

// Download a CSV file: the headcount of every meal, then the student list
function downloadReport() {
  const date = document.getElementById("staffDate").value;
  const mealKey = document.getElementById("staffMeal").value;
  const students = getStudents();
  const lines = ["MessMate daily report", "Date," + date, "", "Meal,Registered,Skipping,Eating,Cook quantity"];
  MEALS.forEach((meal) => {
    const skipping = countSkipping(date, meal.key);
    const eating = students.length - skipping;
    lines.push(meal.label + "," + students.length + "," + skipping + "," + eating + "," + Math.ceil(eating * COOK_BUFFER));
  });
  lines.push("", "Students for " + findMeal(mealKey).label, "Name,Room,Student ID,Status");
  students.forEach((student) => {
    lines.push(student.strName + "," + student.strRoom + "," + student.strSid + "," + getStatus(student, date, mealKey));
  });
  // Make a file in memory, then click an invisible link to download it
  const file = new Blob([lines.join("\n")], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "messmate-report-" + date + ".csv";
  link.click();
  setText("reportStatus", link.download + " downloaded.");
}

// "Clear all data" button: the first click asks, the second click deletes
function clearAllData() {
  const button = document.getElementById("btnClearAll");
  if (!waitingForConfirm) {
    waitingForConfirm = true;
    button.textContent = "Click again to confirm";
    setText("resetStatus", "This deletes all students, menus, feedback and settings.");
    return;
  }
  localStorage.removeItem(KEY_STUDENTS);
  localStorage.removeItem(KEY_MENU);
  localStorage.removeItem(KEY_FEEDBACK);
  localStorage.removeItem(KEY_SETTINGS);
  waitingForConfirm = false;
  button.textContent = "Clear all data";
  setText("resetStatus", "All data cleared.");
  // Put the calculator back to the default values and redraw the dashboard
  document.getElementById("gPerPlate").value = DEFAULT_SETTINGS.gPerPlate;
  document.getElementById("costPerPlate").value = DEFAULT_SETTINGS.costPerPlate;
  loadMenuForm();
  showAllFigures();
  showSavings();
}

// ---------- 9. About page (about.html) ----------

// Check the contact form and save the message
function handleContact(event) {
  event.preventDefault();
  const form = event.target;
  const name = form.cName.value.trim();
  const email = form.cEmail.value.trim();
  const message = form.cMessage.value.trim();
  let nameMessage = "";
  let emailMessage = "";
  let textMessage = "";
  if (name.length < 2) nameMessage = "Please tell us your name.";
  // Simple email shape: text, @, text, a dot, text
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) emailMessage = "Enter a valid email address, e.g. name@college.ac.in";
  if (message.length < 10) textMessage = "Please write at least 10 characters.";
  const nameOk = setError(form.cName, nameMessage);
  const emailOk = setError(form.cEmail, emailMessage);
  const textOk = setError(form.cMessage, textMessage);
  if (!(nameOk && emailOk && textOk)) return;
  const list = getData(KEY_CONTACT, []);
  list.unshift({ strName: name, strEmail: email, strMsg: message, time: Date.now() });
  saveData(KEY_CONTACT, list);
  setText("contactStatus", "Thank you, " + name + "! Your suggestion is saved on this device.");
  form.reset();
}

// ---------- 10. Start ----------

// Run the shared parts, then the code for the page we are on
function startPage() {
  initNav();
  switch (document.body.dataset.page) {
    case "home":
      showMenuCards();
      showCoupon();
      showStats();
      break;
    case "student":
      document.getElementById("studentForm").addEventListener("submit", handleSignIn);
      document.getElementById("btnSignOut").addEventListener("click", handleSignOut);
      document.getElementById("btnResetWeek").addEventListener("click", handleResetWeek);
      document.getElementById("feedbackForm").addEventListener("submit", handleFeedback);
      document.getElementById("planner").addEventListener("change", handlePlannerChange);
      document.getElementById("planner").addEventListener("click", handlePlannerClick);
      showStars();
      showStudentView();
      showFeedbackList();
      break;
    case "staff":
      document.getElementById("gateForm").addEventListener("submit", handleGate);
      // Skip the gate if the password was already typed in this browser tab
      if (sessionStorage.getItem(KEY_STAFF) === "yes") unlockDashboard();
      break;
    case "about":
      document.getElementById("contactForm").addEventListener("submit", handleContact);
      break;
  }
}

// Wait until the page is loaded, then start
document.addEventListener("DOMContentLoaded", startPage);
