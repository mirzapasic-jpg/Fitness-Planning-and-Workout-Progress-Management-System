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
    const html = await D.template(page);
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
  } finally {
    if (token === navigationId) $("app").removeAttribute("aria-busy");
  }
}
async function loadMeals(pageId) {
  const target = $("recoveryMeals");
  if (!target) return;
  try {
    const result = await D.recoveryMeals();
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
