const assert = require("node:assert/strict");
const { chromium } = require(process.env.FORMA_PLAYWRIGHT_PATH || "playwright");

const root = (process.env.FORMA_URL ||
  "http://localhost/MirzaPasic/Fitness-Planning-and-Workout-Progress-Management-System").replace(/\/$/, "");
const password = process.env.FORMA_DEMO_PASSWORD;
assert(password, "Set FORMA_DEMO_PASSWORD for the local Admin account.");
const unique = Date.now().toString(36);
const email = `student-${unique}@example.test`;
const userPassword = "Browser-test-123!";
const exercise = `M4 browser exercise ${unique}`;
const plan = `M4 browser plan ${unique}`;
const date = "2025-03-12";

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.FORMA_BROWSER || undefined });
  const page = await browser.newPage({ viewport: { width: 1350, height: 850 } });
  const errors = [];
  page.on("response", response => {
    if (response.status() >= 400 && ![401, 503].includes(response.status()))
      errors.push(response.status() + " " + response.url());
  });
  page.on("console", message => {
    if (message.type() === "error" && !/Failed to load resource.*(401|503)/.test(message.text()))
      errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("dialog", (dialog) => dialog.accept());
  const client = page.request;
  let adminHeaders;

  async function go(view, selector) {
    await page.evaluate((name) => { location.hash = name; }, view);
    await page.waitForURL(`**/#${view}`);
    await page.locator(selector).waitFor();
    await page.waitForFunction(() => !document.getElementById("app").hasAttribute("aria-busy"));
  }

  async function form(id, values) {
    const target = page.locator(id);
    for (const [name, value] of Object.entries(values)) {
      const field = target.locator(`[name="${name}"]`);
      if (await field.evaluate((element) => element.tagName === "SELECT")) {
        await field.selectOption(value);
      } else {
        await field.fill(value);
      }
    }
    await target.locator("[type=submit]").click();
  }

  async function save(action, type, values, row = null) {
    const target = row || page;
    await target.locator(type ? `[data-action=${action}][data-type=${type}]` : `[data-action=${action}]`).first().click();
    await form("#editorForm", values);
    await page.locator("#editor").waitFor({ state: "hidden" });
    await page.waitForFunction(() => !document.getElementById("app").hasAttribute("aria-busy"));
  }

  const row = (text) => page.getByRole("row").filter({ hasText: text });
  async function remove(target, type) {
    await target.locator(`[data-action=delete][data-type=${type}]`).click();
    await target.waitFor({ state: "hidden" });
  }

  async function login(account, secret) {
    await form("#loginForm", { email: account, password: secret });
    await page.waitForURL("**/#dashboard");
    await page.locator("#dashboardStats .stat").first().waitFor();
  }

  async function logout() {
    await page.getByRole("button", { name: "Log out" }).click();
    await page.locator("#loginForm").waitFor();
    assert.equal(await page.evaluate(() => sessionStorage.getItem("forma-token")), null);
  }

  try {
    await page.goto(`${root}/frontend/#admin`);
    await page.waitForURL("**/#login");
    await form("#loginForm", { email: "admin@forma.demo", password: "wrong-password" });
    await page.getByText("Incorrect email or password.").waitFor();
    await login("admin@forma.demo", password);
    adminHeaders = { Authorization: "Bearer " + await page.evaluate(() => sessionStorage.getItem("forma-token")) };
    await go("admin", "#usersTable table");

    const managedEmail = `managed-${unique}@example.test`;
    await save("add", "user", { name: "Managed account", email: managedEmail, password: userPassword });
    await row(managedEmail).waitFor();
    await save("edit", "user", { name: "Edited managed account" }, row(managedEmail));
    await row(managedEmail).getByText("Edited managed account").waitFor();
    await remove(row(managedEmail), "user");

    await save("add", "exercise", { name: exercise, muscle_group: "Back" });
    await row(exercise).waitFor();
    await save("edit", "exercise", { muscle_group: "Core" }, row(exercise));
    await row(exercise).getByText("Core").waitFor();
    await logout();
    await go("register", "#registerForm");
    await form("#registerForm", { name: "   ", email, password: userPassword, confirmation: userPassword });
    assert(await page.locator("#registerName").evaluate(field => field.validity.customError));
    await form("#registerForm", {
      name: "Browser Test", email, password: userPassword, confirmation: userPassword,
    });
    await page.waitForURL("**/#login");
    await login(email, userPassword);
    await page.getByText("Let's get stronger, Browser.").waitFor();
    assert.equal(await page.locator('nav a[href="#admin"]').count(), 0);
    await page.evaluate(() => { location.hash = "admin"; });
    await page.getByText("Access denied. An Admin account is required.").waitFor();
    await page.waitForURL("**/#dashboard");

    await go("exercises", "#exerciseSearch");
    assert.equal(await page.locator("#addExercise").isVisible(), false);
    await page.locator("#exerciseSearch").fill(exercise);
    await row(exercise).getByText("Core").waitFor();

    await go("profile", "#profileData dl");
    await page.reload();
    await page.locator("#profileData dl").waitFor();
    await save("profile", null, { fitness_goal: "Improve strength" });
    await page.getByText("Improve strength").waitFor();

    await go("workout-plans", "#planList");
    await save("add", "plan", { name: plan, description: "Browser routine", planned_date: date });
    const planCard = page.locator("#planList article").filter({ hasText: plan });
    await planCard.waitFor();
    await save("edit", "plan", { description: "Edited routine" }, planCard);
    await planCard.getByText("Edited routine").waitFor();
    await save("add", "assignment", { exercise_id: { label: exercise }, position: "1", target_sets: "3" });
    const assignment = page.locator("#assignmentTable").getByRole("row").filter({ hasText: exercise });
    await assignment.waitFor();
    await save("edit", "assignment", { target_sets: "4" }, assignment);
    await assignment.getByRole("cell", { name: "4", exact: true }).waitFor();
    await planCard.getByRole("button", { name: "View" }).click();
    await page.locator("#editor").getByText(exercise).waitFor();
    await page.locator("#editor [data-close]").first().click();

    await go("workout-log", "#sessionTable");
    await save("add", "session", { plan_id: { label: plan }, workout_date: date, notes: "First workout" });
    const session = page.locator("#sessionTable").getByRole("row").filter({ hasText: date });
    await session.waitFor();
    await save("edit", "session", { notes: "Edited workout" }, session);
    await session.getByText("Edited workout").waitFor();
    await save("add", "log", { exercise_id: { label: exercise }, sets: "3", reps: "8", weight_kg: "10" });
    const log = page.locator("#logTable").getByRole("row").filter({ hasText: exercise });
    await log.getByText("10 kg").waitFor();
    await save("edit", "log", { weight_kg: "12.25" }, log);
    await log.getByText("12.25 kg").waitFor();
    await page.reload();
    await log.getByText("12.25 kg").waitFor();

    await go("progress", "#personalRecords table");
    await row(exercise).getByText("12.25 kg").waitFor();
    await go("dashboard", "#dashboardStats .stats");
    assert.deepEqual(await page.locator("#dashboardStats strong").allTextContents(), ["1", "3", "294 kg", "1"]);

    await page.route("**/api/meals/recovery", (route) => route.fulfill({ status: 503, json: { error: "Meal suggestions are temporarily unavailable. Please try again later." } }));
    await page.reload();
    await page.locator("#recoveryMeals").getByText(/temporarily unavailable/).waitFor();
    await page.unroute("**/api/meals/recovery");
    await page.route("**/api/meals/recovery", (route) => route.fulfill({ json: { meals: [
      { name: "Test recipe", image: null, ingredients: [{ name: "Chicken", measure: "200 g" }] },
    ] } }));
    await page.getByRole("button", { name: "Try recipes again" }).click();
    await page.locator("#recoveryMeals").getByText("Test recipe").waitFor();
    await page.getByText("Ingredients", { exact: true }).click();
    await page.getByText("200 g Chicken").waitFor();

    await logout();
    await login("admin@forma.demo", password);
    await go("workout-plans", "#planList");
    await save("edit", "plan", { description: "Admin updated a student plan" }, planCard);
    await planCard.getByText("Admin updated a student plan").waitFor();
    await logout();
    await login(email, userPassword);
    await page.setViewportSize({ width: 375, height: 800 });
    await go("workout-log", "#logTable table");
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "mobile page fits its viewport");
    await remove(log, "log");
    await remove(session, "session");
    await go("workout-plans", "#assignmentTable");
    await remove(assignment, "assignment");
    await remove(planCard, "plan");
    await logout();

    await login("admin@forma.demo", password);
    await go("admin", "#usersTable table");
    await remove(row(email), "user");
    await remove(row(exercise), "exercise");
    await logout();
    await login("admin@forma.demo", password);
    await page.route("**/api/auth/me", (route) => route.fulfill({ status: 401, json: { error: "Session expired." } }));
    await page.reload();
    await page.waitForURL("**/#login");
    await page.locator("#loginForm").waitFor();
    assert.equal(await page.evaluate(() => sessionStorage.getItem("forma-token")), null);
    assert.deepEqual(errors, []);
    console.log("PASS browser registration, incorrect and successful login, admin/user views, six-entity CRUD, profile, persistence, personalized charts/dashboard, meal rendering/retry, mobile layout and logout");
  } finally {
    if (adminHeaders) {
      for (const [resource, matches] of [
        ["users", (record) => [email, `managed-${unique}@example.test`].includes(record.email)],
        ["exercises", (record) => record.name === exercise],
      ]) {
        const list = await client.get(`${root}/backend/api/${resource}`, { headers: adminHeaders });
        if (list.ok()) {
          for (const record of (await list.json()).filter(matches)) {
            const deleted = await client.delete(`${root}/backend/api/${resource}/${record.id}`, { headers: adminHeaders });
            assert(deleted.ok(), "browser test fixture cleanup");
          }
        }
      }
    }
    await browser.close();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
