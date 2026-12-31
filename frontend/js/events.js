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
      await D.register(fields);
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
