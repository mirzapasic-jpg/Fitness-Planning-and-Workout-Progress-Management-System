const FitnessData = (() => {
  const state = {
    user: null,
    users: [],
    exercises: [],
    plans: [],
    assignments: [],
    sessions: [],
    logs: [],
  };
  const tokenKey = "forma-token";
  let refreshId = 0;
  const signedIn = () => Boolean(sessionStorage.getItem(tokenKey));
  const user = () => state.user;
  const ownSessions = () => state.sessions.filter((row) => row.user_id === user()?.id);
  const plans = () => state.plans.filter((row) => row.user_id === user()?.id);
  const logs = () => state.logs.filter((row) => row.userId === user()?.id);
  const today = () =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Sarajevo" }).format(new Date());

  const resources = {
    user: "users", profile: "auth/me", exercise: "exercises", plan: "workout-plans",
    assignment: "plan-exercises", session: "workout-sessions", log: "exercise-logs",
  };

  async function template(page) {
    const response = await fetch(`views/${page}.html`);
    if (!response.ok) throw new Error("Could not load this page.");
    return response.text();
  }

  function register({ name, email, password }) {
    return request("auth/register", {
      method: "POST", body: { name, email, password }, publicRequest: true,
    });
  }

  function save(type, id, body) {
    const path = type === "profile" || !id ? resources[type] : `${resources[type]}/${id}`;
    return request(path, { method: id ? "PUT" : "POST", body });
  }

  const remove = (type, id) => request(`${resources[type]}/${id}`, { method: "DELETE" });
  const recoveryMeals = () => request("meals/recovery");

  function clearSession() {
    sessionStorage.removeItem(tokenKey);
    state.user = null;
    for (const key of Object.keys(state)) if (key !== "user") state[key] = [];
  }

  async function request(path, { method = "GET", body, publicRequest = false } = {}) {
    const token = sessionStorage.getItem(tokenKey);
    const headers = { Accept: "application/json" };
    if (token && !publicRequest) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    let response;
    try {
      response = await fetch(`../backend/api/${path}`, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new Error("Could not reach the Fitness Planner server. Try again.");
    }
    const data = await response.json().catch(() => null);
    if (response.status === 401 && !publicRequest && sessionStorage.getItem(tokenKey) === token) {
      clearSession();
      location.hash = "login";
    }
    if (response.status === 403) throw new Error(data?.error || "Access denied.");
    if (!response.ok || data === null) throw new Error(data?.error || "The server could not complete your request.");
    return data;
  }

  async function login(email, password) {
    const result = await request("auth/login", {
      method: "POST", body: { email, password }, publicRequest: true,
    });
    clearSession();
    sessionStorage.setItem(tokenKey, result.token);
    state.user = result.user;
  }

  async function refresh() {
    const currentRefresh = ++refreshId;
    const token = sessionStorage.getItem(tokenKey);
    const currentUser = await request("auth/me");
    const [exercises, plans, assignments, sessions, logs, users] = await Promise.all([
      request("exercises"), request("workout-plans"), request("plan-exercises"),
      request("workout-sessions"), request("exercise-logs"),
      currentUser.role === "Admin" ? request("users") : [],
    ]);
    if (sessionStorage.getItem(tokenKey) !== token || currentRefresh !== refreshId) return;
    const sessionsById = new Map(sessions.map((row) => [row.id, row]));
    Object.assign(state, {
      user: currentUser,
      users,
      exercises: exercises.map((row) => ({ ...row, muscle: row.muscle_group })),
      plans: plans.map((row) => ({
        ...row, date: row.planned_date,
        exerciseIds: assignments.filter((entry) => entry.plan_id === row.id)
          .sort((a, b) => a.position - b.position).map((entry) => entry.exercise_id),
      })),
      assignments,
      sessions,
      logs: logs.filter((row) => sessionsById.has(row.session_id)).map((row) => ({
        ...row, userId: sessionsById.get(row.session_id).user_id,
        date: sessionsById.get(row.session_id).workout_date,
        exerciseId: row.exercise_id, weight: Number(row.weight_kg),
      })),
    });
  }

  function stats() {
    const rows = logs();
    const sessions = ownSessions();
    return {
      records: rows.length,
      workouts: sessions.length,
      sets: rows.reduce((total, row) => total + row.sets, 0),
      volume: rows.reduce((total, row) => total + row.sets * row.reps * row.weight, 0),
      recent: sessions.map((row) => row.workout_date).sort().pop() || "No workouts yet",
    };
  }

  return { state, signedIn, clearSession, request, template, register, save, remove, recoveryMeals, login, refresh, user, logs, plans, today, stats };
})();
