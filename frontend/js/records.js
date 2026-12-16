const resources = {
  user: "users", profile: "auth/me", exercise: "exercises", plan: "workout-plans",
  assignment: "plan-exercises", session: "workout-sessions", log: "exercise-logs",
};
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

function renderRelatedRecords() {
  const admin = D.user().role === "Admin";
  if (currentPage === "workout-plans") {
    $("assignmentTable").innerHTML = table(
      ["Plan", "Exercise", "Position", "Target sets", "Target reps", "Target kg", "Actions"],
      S.assignments.map((row) => {
        const plan = S.plans.find((entry) => entry.id === row.plan_id);
        const title = plan ? plan.name + (admin ? ` · ${ownerName(plan.user_id)}` : "") : "Plan";
        return `<tr><td>${esc(title)}</td><td>${esc(exerciseName(row.exercise_id))}</td><td>${row.position}</td><td>${row.target_sets ?? "—"}</td><td>${row.target_reps ?? "—"}</td><td>${esc(row.target_weight_kg ?? "—")}</td><td>${actions("assignment", row.id)}</td></tr>`;
      }),
    );
  }
  if (currentPage === "workout-log") {
    $("sessionTable").innerHTML = table(
      ["Date", ...(admin ? ["Owner"] : []), "Plan", "Notes", "Actions"],
      S.sessions.map((row) => `<tr><td>${esc(row.workout_date)}</td>${admin ? `<td>${esc(ownerName(row.user_id))}</td>` : ""}<td>${esc(S.plans.find((plan) => plan.id === row.plan_id)?.name || "—")}</td><td>${esc(row.notes || "—")}</td><td>${actions("session", row.id)}</td></tr>`),
    );
  }
}

function openEditor(type, id) {
  const admin = D.user()?.role === "Admin";
  if (!D.user() || (["user", "exercise"].includes(type) && !admin)) return;
  const row = id ? collection(type)?.find((record) => record.id === Number(id)) : null;
  if (id && !row) return;
  const values = row || {};
  const text = (name, label, max, required = true, kind = "text") =>
    input(name, label, values[name], kind, `${required ? "required" : ""} maxlength="${max}"`);
  const number = (name, label, min, max, step, required = false, fallback = "") =>
    input(name, label, values[name] ?? fallback, "number",
      `min="${min}" max="${max}" step="${step}" ${required ? "required" : ""}`);
  const owner = () => admin
    ? select("user_id", "Owner", S.users.map((user) => [user.id, user.name]), values.user_id ?? D.user().id)
    : "";
  const planOptions = S.plans.map((plan) => [plan.id, plan.name + (admin ? ` · ${ownerName(plan.user_id)}` : "")]);
  const exercises = S.exercises.map((exercise) => [exercise.id, exercise.name]);
  if ((type === "assignment" && (!planOptions.length || !exercises.length)) ||
      (type === "log" && (!S.sessions.length || !exercises.length))) {
    notify(type === "assignment" ? "Create a plan and add an exercise first." : "Create a workout session and add an exercise first.");
    return;
  }

  let fields = "";
  if (type === "exercise") {
    fields = text("name", "Exercise name", 100) + text("muscle_group", "Muscle group", 50);
  } else if (type === "plan") {
    fields = owner() + text("name", "Plan name", 100) + text("description", "Description", 65535, false)
      + input("planned_date", "Planned date", values.planned_date || D.today(), "date", "required");
  } else if (type === "assignment") {
    fields = select("plan_id", "Plan", planOptions, values.plan_id)
      + select("exercise_id", "Exercise", exercises, values.exercise_id)
      + number("position", "Position in plan", 1, 65535, 1, true, 1)
      + number("target_sets", "Target sets", 1, 65535, 1)
      + number("target_reps", "Target reps", 1, 65535, 1)
      + number("target_weight_kg", "Target weight (kg)", 0, 9999.99, 0.01);
  } else if (type === "session") {
    fields = owner() + select("plan_id", "Workout plan", [["", "No plan"], ...planOptions], values.plan_id ?? "")
      + input("workout_date", "Workout date", values.workout_date || D.today(), "date", `required max="${D.today()}"`)
      + text("notes", "Notes", 65535, false);
  } else if (type === "log") {
    fields = select("session_id", "Workout session", S.sessions.map((session) => [
      session.id, session.workout_date + (admin ? ` · ${ownerName(session.user_id)}` : ""),
    ]), values.session_id)
      + select("exercise_id", "Exercise", exercises, values.exercise_id)
      + number("sets", "Sets", 1, 65535, 1, true, 3)
      + number("reps", "Repetitions (seconds for timed exercises)", 1, 65535, 1, true, 10)
      + number("weight_kg", "Weight (kg)", 0, 9999.99, 0.01, true, 0);
  } else {
    fields = text("name", "Full name", 100) + text("email", "Email", 255, true, "email")
      + input("password", row ? "New password (optional)" : "Password", "", "password",
        `autocomplete="new-password" minlength="8" maxlength="72" ${row ? "" : "required"}`)
      + number("age", "Age", 1, 65535, 1)
      + number("height_cm", "Height (cm)", 0.01, 999.99, 0.01)
      + number("weight_kg", "Weight (kg)", 0, 9999.99, 0.01)
      + input("fitness_goal", "Fitness goal", values.fitness_goal ?? "Build fitness", "text", 'required maxlength="255"');
    if (type === "user") {
      fields += select("role", "Role", [["User", "User"], ["Admin", "Admin"]], values.role || "User");
    }
  }
  editing = { type, id: row?.id };
  $("editorTitle").textContent = `${row ? "Edit" : "Add"} ${recordNames[type]}`;
  $("fields").innerHTML = fields;
  $("formError").textContent = "";
  $("editor").showModal();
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
  const path = type === "profile" || !id ? resources[type] : `${resources[type]}/${id}`;
  const button = event.submitter || event.target.querySelector("[type=submit]");
  button.disabled = true;
  $("formError").textContent = "";
  try {
    await D.request(path, { method: id ? "PUT" : "POST", body: data });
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
    await D.request(`${resources[type]}/${id}`, { method: "DELETE" });
    notify("Record deleted.");
    await showPage(currentPage);
  } catch (error) {
    notify(error.message);
  }
}
