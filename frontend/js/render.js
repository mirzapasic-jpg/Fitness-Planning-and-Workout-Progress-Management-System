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
      + input("planned_date", "Planned date", values.planned_date || D.today(), "date", 'required min="1000-01-01" max="9999-12-31"');
  } else if (type === "assignment") {
    fields = select("plan_id", "Plan", planOptions, values.plan_id)
      + select("exercise_id", "Exercise", exercises, values.exercise_id)
      + number("position", "Position in plan", 1, 65535, 1, true, 1)
      + number("target_sets", "Target sets", 1, 65535, 1)
      + number("target_reps", "Target reps", 1, 65535, 1)
      + number("target_weight_kg", "Target weight (kg)", 0, 9999.99, 0.01);
  } else if (type === "session") {
    fields = owner() + select("plan_id", "Workout plan", [["", "No plan"], ...planOptions], values.plan_id ?? "")
      + input("workout_date", "Workout date", values.workout_date || D.today(), "date", `required min="1000-01-01" max="${D.today()}"`)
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
    fields = text("name", "Full name", 100) + text("email", "Email", 254, true, "email")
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
