const recordNames = {
  user: "user", profile: "profile", exercise: "exercise", plan: "workout plan",
  assignment: "plan exercise", session: "workout session", log: "exercise log",
};

function collection(type) {
  return {
    user: S.users, profile: [D.user()], exercise: S.exercises, plan: S.plans,
    assignment: S.assignments, session: S.sessions, log: S.logs,
  }[type];
}

function ownerName(id) {
  return S.users.find((row) => row.id === id)?.name || D.user()?.name;
}

async function saveEditor(event) {
  event.preventDefault();
  if (!editing) return;
  const { type, id } = editing;
  const data = Object.fromEntries(new FormData(event.target));
  for (const key of Object.keys(data)) {
    if (key !== "password") data[key] = data[key].trim();
  }
  if (data.password === "") delete data.password;
  for (const key of ["age", "height_cm", "weight_kg", "target_sets", "target_reps", "target_weight_kg", "plan_id", "notes"]) {
    if (data[key] === "") data[key] = null;
  }
  const button = event.submitter || event.target.querySelector("[type=submit]");
  button.disabled = true;
  $("formError").textContent = "";
  try {
    await D.save(type, id, data);
    if ($("editor").open) $("editor").close();
    notify("Changes saved.");
    await showPage(currentPage);
  } catch (error) {
    if ($("editor").open) $("formError").textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

async function removeRecord(type, id) {
  if (type === "user" && id === D.user().id) {
    notify("You cannot delete your active account.");
    return;
  }
  const label = type === "user" ? "This also deletes their workouts and plans." :
    type === "session" ? "This also deletes the exercise logs for the session." : "";
  if (!confirm(`Delete this ${recordNames[type]}? ${label}`)) return;
  try {
    await D.remove(type, id);
    notify("Record deleted.");
    await showPage(currentPage);
  } catch (error) {
    notify(error.message);
  }
}
