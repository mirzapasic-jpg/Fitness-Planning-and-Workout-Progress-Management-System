/* Load and render SPA views with current API data. */
const D = FitnessData,
  S = D.state;
const pages = {
  dashboard: "Dashboard",
  "workout-plans": "Workout plans",
  exercises: "Exercise library",
  "workout-log": "Workout log",
  progress: "Progress",
  profile: "My profile",
  admin: "Admin",
  login: "Log in",
  register: "Register",
};
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const $ = (id) => document.getElementById(id);
const exerciseName = (id) =>
  S.exercises.find((e) => e.id === id)?.name || "Removed exercise";
let currentPage = "",
  navigationId = 0,
  editing = null,
  noticeTimer;
function notify(message) {
  $("notice").textContent = message;
  $("notice").style.display = "block";
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => ($("notice").style.display = "none"), 4200);
}
function navigation() {
  document.querySelector("nav").innerHTML = Object.entries(pages)
    .filter(() => D.user())
    .filter(([p]) =>
      p === "admin"
        ? D.user()?.role === "Admin"
        : !["login", "register"].includes(p),
    )
    .map(
      ([p, n]) =>
        `<a href="#${p}" ${p === currentPage ? 'class="active" aria-current="page"' : ""}>${n}</a>`,
    )
    .join("");
  $("account").innerHTML = D.user()
    ? `<span>${esc(D.user().name)} · ${esc(D.user().role)}</span><button class="secondary" data-action="logout">Log out</button>`
    : '<a href="#login">Log in</a><a href="#register">Register</a>';
}
async function showPage(page) {
  if (location.hash !== `#${page}`) {
    location.hash = page;
    return;
  }
  await loadPage(page);
}
async function loadPage(page) {
  const token = ++navigationId;
  if (!Object.hasOwn(pages, page)) {
    page = "dashboard";
    notify("Unknown page. Showing dashboard.");
  }
  const publicPage = ["login", "register"].includes(page);
  if (!D.signedIn() && !publicPage) {
    location.hash = "login";
    return;
  }
  if ($("editor").open) $("editor").close();
  currentPage = page;
  navigation();
  $("app").setAttribute("aria-busy", "true");
  $("app").textContent = "Loading…";
  try {
    if (!publicPage) await D.refresh();
    if (token !== navigationId || (!publicPage && !D.signedIn())) return;
    if (page === "admin" && D.user()?.role !== "Admin") {
      notify("Access denied. An Admin account is required.");
      location.hash = "dashboard";
      return;
    }
    navigation();
    const response = await fetch(`views/${page}.html`);
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    const html = await response.text();
    if (token !== navigationId) return;
    $("app").innerHTML = html;
    renderPage();
    if (["workout-plans", "workout-log"].includes(page)) renderRelatedRecords();
    if (page === "dashboard") loadMeals(token);
    $("app").focus();
  } catch (error) {
    if (token !== navigationId) return;
    $("app").innerHTML =
      `<section class="card"><h1>Unable to load this page</h1><p>${esc(error.message)}</p><button data-action="retry">Try again</button></section>`;
    console.error(error);
  } finally {
    if (token === navigationId) $("app").removeAttribute("aria-busy");
  }
}
const statCards = (items) =>
  `<div class="stats">${items.map(([title, value]) => `<div class="stat"><small>${esc(title)}</small><strong>${esc(value)}</strong></div>`).join("")}</div>`;
const actions = (type, id, view = false) =>
  `${view ? `<button data-action="view" data-type="${type}" data-id="${id}">View</button>` : ""}<button class="secondary" data-action="edit" data-type="${type}" data-id="${id}">Edit</button><button class="danger" data-action="delete" data-type="${type}" data-id="${id}">Delete</button>`;
function table(headers, rows) {
  return rows.length
    ? `<div class="table-wrap"><table><thead><tr>${headers.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`
    : '<p class="empty">Nothing here yet. Add your first entry to get started.</p>';
}
function logTable(rows, editable = true) {
  const showOwner = editable && D.user().role === "Admin";
  return table(
    [
      "Date",
      ...(showOwner ? ["Owner"] : []),
      "Exercise",
      "Sets × reps",
      "Weight",
      ...(editable ? ["Actions"] : []),
    ],
    rows
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
      .map(
        (l) =>
          `<tr><td>${esc(l.date)}</td>${showOwner ? `<td>${esc(ownerName(l.userId))}</td>` : ""}<td>${esc(exerciseName(l.exerciseId))}</td><td>${l.sets} × ${l.reps}</td><td>${l.weight} kg</td>${editable ? `<td>${actions("log", l.id)}</td>` : ""}</tr>`,
      ),
  );
}
function renderPage() {
  const st = D.stats();
  if (currentPage === "dashboard") {
    $("greeting").textContent =
      `Let's get stronger, ${D.user().name.split(" ")[0]}.`;
    $("dashboardStats").innerHTML = statCards([
      ["Completed workouts", st.workouts],
      ["Total sets", st.sets],
      ["Training volume", `${st.volume.toLocaleString()} kg`],
      ["Active plans", D.plans().length],
    ]);
    $("recentActivity").innerHTML = logTable(
      D.logs()
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 4),
      false,
    );
    $("upcomingPlans").innerHTML =
      D.plans()
        .filter((p) => p.date >= D.today())
        .sort((a, b) => a.date.localeCompare(b.date))
        .map(
          (p) =>
            `<p><strong>${esc(p.name)}</strong><br><span class="muted">${esc(p.date)} · ${p.exerciseIds.length} exercises</span></p>`,
        )
        .join("") || "<p>No upcoming plans. Schedule one in Workout plans.</p>";
  }
  if (currentPage === "exercises") {
    const groups = [...new Set(S.exercises.map((row) => row.muscle))].sort();
    $("muscleFilter").innerHTML = '<option value="">All muscle groups</option>' +
      groups.map((group) => '<option>' + esc(group) + '</option>').join("");
    $("addExercise").hidden = D.user().role !== "Admin";
    renderExercises();
  }
  if (currentPage === "workout-plans") {
    $("planList").innerHTML =
      S.plans
        .map(
          (p) =>
            `<article class="card"><span class="eyebrow">${esc(p.date)}${D.user().role === "Admin" ? " · " + esc(ownerName(p.user_id)) : ""}</span><h2>${esc(p.name)}</h2><p class="muted">${esc(p.description)}</p><p>${p.exerciseIds.length} exercises</p><div class="actions">${actions("plan", p.id, true)}</div></article>`,
        )
        .join("") ||
      '<p class="empty">No plans yet. Create your first routine.</p>';
  }
  if (currentPage === "workout-log") {
    $("logStats").innerHTML = statCards([
      ["Logged exercises", st.records],
      ["Total sets", st.sets],
      ["Completed workouts", st.workouts],
      ["Most recent", st.recent],
    ]);
    $("logTable").innerHTML = logTable(S.logs);
  }
  if (currentPage === "progress") {
    $("progressStats").innerHTML = statCards([
      ["Completed workouts", st.workouts],
      ["Total sets", st.sets],
      ["Training volume", `${st.volume.toLocaleString()} kg`],
      ["Logged exercises", st.records],
    ]);
    $("chartExercise").innerHTML = S.exercises
      .map((e) => `<option value="${e.id}">${esc(e.name)}</option>`)
      .join("");
    renderCharts();
    $("personalRecords").innerHTML = table(
      ["Exercise", "Best weight", "Best set volume"],
      S.exercises
        .filter((e) => D.logs().some((l) => l.exerciseId === e.id))
        .map((e) => {
          const logs = D.logs().filter((l) => l.exerciseId === e.id);
          return `<tr><td>${esc(e.name)}</td><td>${Math.max(...logs.map((l) => l.weight))} kg</td><td>${Math.max(...logs.map((l) => l.reps * l.weight))} kg</td></tr>`;
        }),
    );
  }
  if (currentPage === "profile") {
    $("profileData").innerHTML = `<dl class="profile-details">${[
      ["Name", D.user().name],
      ["Email", D.user().email],
      ["Age", D.user().age || "Not set"],
      ["Height", D.user().height_cm ? D.user().height_cm + " cm" : "Not set"],
      ["Weight", D.user().weight_kg ? D.user().weight_kg + " kg" : "Not set"],
      ["Fitness goal", D.user().fitness_goal || "Not set"],
    ]
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`)
      .join("")}</dl>`;
  }
  if (currentPage === "admin") {
    if (D.user()?.role !== "Admin") return;
    $("adminStats").innerHTML = statCards([
      ["Users", S.users.length],
      ["Exercises", S.exercises.length],
      ["Plans", S.plans.length],
      ["Workout records", S.logs.length],
    ]);
    $("usersTable").innerHTML = table(
      ["Name", "Email", "Role", "Actions"],
      S.users.map(
        (u) =>
          `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td><span class="tag">${u.role}</span></td><td>${actions("user", u.id)}</td></tr>`,
      ),
    );
    $("adminExercises").innerHTML = table(
      ["Exercise", "Muscle", "Actions"],
      S.exercises.map(
        (e) =>
          `<tr><td>${esc(e.name)}</td><td>${esc(e.muscle)}</td><td>${actions("exercise", e.id)}</td></tr>`,
      ),
    );
  }
}
function renderExercises() {
  const q = $("exerciseSearch").value.toLowerCase().trim(),
    muscle = $("muscleFilter").value;
  const rows = S.exercises.filter(
    (e) => e.name.toLowerCase().includes(q) && (!muscle || e.muscle === muscle),
  );
  $("exerciseList").innerHTML = table(
    ["Exercise", "Muscle group", ...(D.user().role === "Admin" ? ["Actions"] : [])],
    rows.map(
      (e) =>
        `<tr><td><strong>${esc(e.name)}</strong></td><td><span class="tag">${esc(e.muscle)}</span></td>${D.user().role === "Admin" ? `<td>${actions("exercise", e.id)}</td>` : ""}</tr>`,
    ),
  );
  $("exerciseCount").textContent = `${rows.length} exercises`;
}
const input = (name, label, value = "", type = "text", attributes = "") =>
  `<label for="field-${name}">${label}</label><input id="field-${name}" name="${name}" type="${type}" value="${esc(value)}" ${attributes}>`;
const select = (name, label, options, value) =>
  `<label for="field-${name}">${label}</label><select id="field-${name}" name="${name}">${options.map(([id, title]) => `<option value="${esc(id)}" ${String(value) === String(id) ? "selected" : ""}>${esc(title)}</option>`).join("")}</select>`;
function renderCharts() {
  if (currentPage !== "progress" || !$("chartExercise")) return;
  const logs = D.logs(),
    dates = [...new Set(logs.map((l) => l.date))].sort();
  drawChart(
    "activityChart",
    dates.map((date) => ({
      label: date,
      value: logs
        .filter((l) => l.date === date)
        .reduce((n, l) => n + l.sets, 0),
    })),
    "sets",
  );
  const id = Number($("chartExercise").value);
  drawChart(
    "strengthChart",
    dates
      .filter((date) =>
        logs.some((l) => l.date === date && l.exerciseId === id),
      )
      .map((date) => ({
        label: date,
        value: Math.max(
          ...logs
            .filter((l) => l.date === date && l.exerciseId === id)
            .map((l) => l.weight),
        ),
      })),
    "kg",
  );
}
function drawChart(id, points, unit) {
  const canvas = $(id),
    ctx = canvas.getContext("2d"),
    width = canvas.clientWidth || 400,
    height = 230,
    ratio = devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  ctx.scale(ratio, ratio);
  ctx.clearRect(0, 0, width, height);
  const detail = $(id + "Details");
  detail.textContent = points.length
    ? "Hover, tap, or focus a bar for its value."
    : "No workout data yet. Log a workout to see your progress.";
  canvas.setAttribute(
    "aria-label",
    `${unit === "sets" ? "Sets per workout date" : "Best weight over time"}: ${points.map((p) => `${p.label}: ${p.value} ${unit}`).join(", ") || "No data"}`,
  );
  const max = Math.max(1, ...points.map((p) => p.value)),
    left = 40,
    bottom = 192,
    plot = width - left - 12;
  ctx.font = "11px system-ui";
  ctx.fillStyle = "#657773";
  for (let i = 0; i <= 4; i++) {
    const y = bottom - i * 40;
    ctx.fillText(Math.round((max * i) / 4), 0, y + 4);
    ctx.strokeStyle = "#e5ece6";
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  const step = plot / Math.max(1, points.length);
  points.forEach((p, i) => {
    const x = left + i * step + step * 0.18,
      h = (p.value / max) * 160;
    ctx.fillStyle = "#388761";
    ctx.fillRect(x, bottom - h, step * 0.64, Math.max(h, 2));
    if (points.length < 9) {
      ctx.save();
      ctx.translate(x, bottom + 18);
      ctx.fillStyle = "#657773";
      ctx.fillText(p.label.slice(5), 0, 0);
      ctx.restore();
    }
  });
  let selected = 0;
  const display = (i) => {
    if (!points.length) return;
    selected = Math.max(0, Math.min(points.length - 1, i));
    detail.textContent = `${points[selected].label}: ${points[selected].value} ${unit}`;
  };
  canvas.onpointermove = (e) => display(Math.floor((e.offsetX - left) / step));
  canvas.onclick = (e) => display(Math.floor((e.offsetX - left) / step));
  canvas.onfocus = () => display(selected);
  canvas.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      display(selected + (e.key === "ArrowRight" ? 1 : -1));
    }
  };
}
document.addEventListener("click", (event) => {
  const close = event.target.closest("[data-close]");
  if (close) {
    $("editor").close();
    return;
  }
  const b = event.target.closest("[data-action]");
  if (!b) return;
  const { action, type, id } = b.dataset;
  if (action === "add") openEditor(type);
  if (action === "edit") openEditor(type, Number(id));
  if (action === "delete") removeRecord(type, Number(id));
  if (action === "profile") openEditor("profile", D.user().id);
  if (action === "retry") loadPage(currentPage);
  if (action === "retry-meals") {
    $("retryMeals").hidden = true;
    $("recoveryMeals").textContent = "Loading meal suggestions…";
    loadMeals(navigationId);
  }
  if (action === "logout") {
    D.clearSession();
    $("app").textContent = "";
    location.hash = "login";
    navigation();
    notify("Logged out.");
  }
  if (action === "view") {
    const p = S.plans.find((p) => p.id === Number(id));
    if (!p) return;
    $("editorTitle").textContent = p.name;
    $("fields").innerHTML =
      `<p>${esc(p.description)}</p><p>Planned: ${esc(p.date)}</p><ul class="plan-list">${p.exerciseIds.map((id) => `<li>${esc(exerciseName(id))}</li>`).join("")}</ul>`;
    $("formError").textContent = "";
    $("editorForm").querySelector("[type=submit]").hidden = true;
    $("editor").showModal();
  }
});
$("editor").addEventListener("close", () => {
  $("editorForm").querySelector("[type=submit]").hidden = false;
  editing = null;
});
$("editorForm").addEventListener("submit", saveEditor);
document.addEventListener("input", (e) => {
  if (e.target.id === "exerciseSearch") renderExercises();
});
document.addEventListener("change", (e) => {
  if (e.target.id === "muscleFilter") renderExercises();
  if (e.target.id === "chartExercise") renderCharts();
});
async function loadMeals(pageId) {
  const target = $("recoveryMeals");
  if (!target) return;
  try {
    const result = await D.request("meals/recovery");
    if (pageId !== navigationId) return;
    target.innerHTML = result.meals.map((meal) => {
      let image = "";
      try {
        const url = new URL(meal.image);
        if (url.protocol === "https:" && ["www.themealdb.com", "themealdb.com"].includes(url.hostname)) {
          image = `<img class="meal-image" src="${esc(url.href)}" alt="" loading="lazy">`;
        }
      } catch {
        // Recipe details remain available when a photo is missing.
      }
      return `<article class="meal-recipe">${image}<h3>${esc(meal.name)}</h3><details><summary>Ingredients</summary><ul>${meal.ingredients.map((item) => `<li>${esc(item.measure)} ${esc(item.name)}</li>`).join("")}</ul></details></article>`;
    }).join("");
  } catch (error) {
    if (pageId === navigationId) {
      target.textContent = error.message;
      $("retryMeals").hidden = false;
    }
  }
}

document.addEventListener("submit", async (event) => {
  if (!["loginForm", "registerForm"].includes(event.target.id)) return;
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(event.target));
  const error = $("authError");
  const button = event.target.querySelector("[type=submit]");
  error.textContent = "";
  if (event.target.id === "registerForm" && fields.password !== fields.confirmation) {
    error.textContent = "Passwords do not match.";
    return;
  }
  button.disabled = true;
  try {
    if (event.target.id === "registerForm") {
      await D.request("auth/register", {
        method: "POST", body: { name: fields.name, email: fields.email, password: fields.password },
        publicRequest: true,
      });
      notify("Account created. Log in to get started.");
      location.hash = "login";
    } else {
      await D.login(fields.email, fields.password);
      notify("Logged in.");
      location.hash = "dashboard";
    }
  } catch (exception) {
    error.textContent = exception.message;
  } finally {
    button.disabled = false;
  }
});
window.addEventListener("hashchange", () =>
  loadPage(location.hash.slice(1) || "dashboard"),
);
let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(renderCharts, 100);
});
if (!location.hash) location.hash = "dashboard";
else loadPage(location.hash.slice(1));
