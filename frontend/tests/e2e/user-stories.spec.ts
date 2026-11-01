import { expect, test } from "@playwright/test";
import { account, apiBase, fixture, jsonGet, login, openWorld, password, stories } from "./support";

test.setTimeout(90_000);

test("register in the browser, reject a duplicate account and end the session", stories("US-E1-01", "US-E1-02"), async ({ page, request }) => {
  const email = `signup-${Date.now()}@example.com`;
  await page.goto("/");
  await page.getByRole("tab", { name: "Register", exact: true }).click();
  await page.getByLabel("Display name", { exact: true }).fill("Browser registrant");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password", { exact: true }).fill("Mismatch123");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Welcome back/ })).toHaveCount(0);
  await expect(page.getByRole("alert")).toContainText(/match/i);
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Welcome back/ })).toBeVisible();
  await page.getByRole("button", { name: "Logout", exact: true }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("access_token"))).toBeNull();
  await page.getByRole("tab", { name: "Register", exact: true }).click();
  await page.getByLabel("Display name", { exact: true }).fill("Duplicate");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(/already registered/i);
  expect((await request.post(`${apiBase}/auth/login`, { data: { email, password } })).ok()).toBeTruthy();
});

test("profile edits and password changes survive logout and reload", stories("US-E1-03", "US-E1-02"), async ({ page, request }) => {
  const user = await account(request);
  await login(page, user.email);
  await page.getByRole("button", { name: "Open user profile", exact: true }).first().click();
  await expect(page.getByText(user.email, { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Edit Profile", exact: true }).click();
  await page.getByLabel("Display name", { exact: true }).fill("Updated browser profile");
  await page.getByLabel("Bio", { exact: true }).fill("Writes northern histories.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Writes northern histories.")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Open user profile", exact: true }).first().click();
  await expect(page.getByText("Updated browser profile", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Change Password", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Current password", { exact: true }).fill("WrongPassword123");
  await dialog.getByLabel("New password", { exact: true }).fill("NewPassword456");
  await dialog.getByLabel("Confirm new password", { exact: true }).fill("NewPassword456");
  await dialog.getByRole("button", { name: "Change password", exact: true }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByLabel("Current password", { exact: true }).fill(password);
  await dialog.getByRole("button", { name: "Change password", exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Logout", exact: true }).click();
  expect((await request.post(`${apiBase}/auth/login`, { data: { email: user.email, password } })).ok()).toBeFalsy();
  await login(page, user.email, "NewPassword456");
});

test("world discovery searches descriptions, sorts names and groups owned worlds", stories("US-E2-03", "US-E5-01"), async ({ page, request }) => {
  const f = await fixture(request, "WorldSearch");
  const prefix = `Sort${Date.now()}`;
  for (const suffix of ["Zulu", "Alpha"]) {
    const response = await request.post(`${apiBase}/worlds`, { headers: f.headers, data: {
      name: `${prefix} ${suffix}`, description: `${prefix} searchable-archive`, visibility: "private",
    } });
    expect(response.ok()).toBeTruthy();
  }
  await login(page, f.owner.email);
  await page.getByRole("button", { name: "World Management", exact: true }).click();
  await page.getByRole("button", { name: "Owned by me", exact: true }).click();
  await page.getByPlaceholder("Search worlds...").fill(`${prefix} searchable-archive`);
  await expect(page.locator(".worlds-card")).toHaveCount(2);
  await page.getByRole("combobox").selectOption("name-asc");
  await expect(page.locator(".worlds-card").first()).toContainText("Alpha");
  await page.getByRole("combobox").selectOption("name-desc");
  await expect(page.locator(".worlds-card").first()).toContainText("Zulu");
  await expect(page.locator(".worlds-card").first()).toContainText("Owner");
  await page.getByPlaceholder("Search worlds...").fill("no-such-story-world");
  await expect(page.getByRole("heading", { name: "No worlds found" })).toBeVisible();
});

test("owner changes visibility and collaboration, saves description and confirms deletion", stories("US-E2-02", "US-E2-05"), async ({ page, request }) => {
  const f = await fixture(request, "WorldSettings");
  const outsider = await account(request, "Outsider");
  await login(page, f.owner.email);
  await openWorld(page, f.world.name);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("World Description").fill("Updated setting persisted from browser.");
  await page.getByRole("button", { name: "Save description", exact: true }).click();
  await expect.poll(async () => (await jsonGet(request, `/worlds/${f.world.id}`, f.headers)).description).toBe("Updated setting persisted from browser.");
  await page.getByRole("button", { name: "Manage access", exact: true }).click();
  const access = page.getByRole("dialog");
  await access.getByLabel("World Visibility").selectOption("public");
  await access.getByLabel("Collaboration").selectOption("disabled");
  await access.getByRole("button", { name: "Save access", exact: true }).click();
  await expect(access).toBeHidden();
  expect((await jsonGet(request, `/worlds/${f.world.id}`, outsider.headers)).visibility).toBe("public_view");
  await page.getByRole("button", { name: "Manage access", exact: true }).click();
  await access.getByLabel("World Visibility").selectOption("private");
  await access.getByRole("button", { name: "Save access", exact: true }).click();
  await expect(access).toBeHidden();
  expect((await request.get(`${apiBase}/worlds/${f.world.id}`, { headers: outsider.headers })).ok()).toBeFalsy();
  await page.getByRole("button", { name: "Delete World", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel", exact: true }).click();
  expect((await request.get(`${apiBase}/worlds/${f.world.id}`, { headers: f.headers })).ok()).toBeTruthy();
  await page.getByRole("button", { name: "Delete World", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete world", exact: true }).click();
  await expect.poll(async () => (await request.get(`${apiBase}/worlds/${f.world.id}`, { headers: f.headers })).status()).toBe(404);
  await page.reload();
  await page.getByRole("button", { name: "World Management", exact: true }).click();
  await page.getByPlaceholder("Search worlds...").fill(f.world.name);
  await expect(page.locator(".worlds-card")).toHaveCount(0);
});

test("custom type and entity lifecycle persist images, edits and committed history", stories("US-E3-01", "US-E3-02", "US-E3-03", "US-E3-04", "US-E3-05", "US-E7-01", "US-E7-02"), async ({ page, request }) => {
  const f = await fixture(request, "EntityLifecycle");
  await login(page, f.owner.email);
  await openWorld(page, f.world.name);
  await page.getByRole("button", { name: "Entities", exact: true }).click();
  await page.getByRole("button", { name: "New Type", exact: true }).click();
  await page.getByLabel("Type name").fill("Relic");
  await page.getByRole("button", { name: "Create Type", exact: true }).click();
  await expect(page.locator(".entity-type-builder")).toBeHidden();
  const types = await jsonGet(request, `/worlds/${f.world.id}/entity-types`, f.headers);
  expect(types.some((t: { name: string }) => t.name === "Relic")).toBeTruthy();
  await page.getByRole("button", { name: "New Entity", exact: true }).click();
  let form = page.locator(".entity-editor-form");
  await form.getByRole("combobox", { name: "Entity Type", exact: true }).selectOption({ label: "Relic" });
  await form.getByLabel("Name", { exact: false }).fill("Silver compass");
  await form.getByRole("textbox", { name: "Summary", exact: true }).fill("Points towards the northern archive.");
  // Real PNG uploaded through the browser; no resource endpoint is intercepted.
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAPAAAAC0CAIAAAAl/ja/AAAB+0lEQVR4nO3SQQ3AIADAQJgbXCELuTNBQtLcKeijc+0zoOJ7HQA3GZoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQ5NiaFIMTYqhSTE0KYYmxdCkGJoUQzNKfu/FAonGKZTAAAAAAElFTkSuQmCC", "base64");
  await form.locator('input[type="file"]').setInputFiles({ name: "compass.png", mimeType: "image/png", buffer: png });
  const crop = page.getByRole("dialog");
  await expect(crop).toBeVisible();
  await crop.getByRole("button", { name: "Use this crop", exact: true }).click();
  await expect(crop).toBeHidden();
  await form.getByRole("button", { name: "Create Entity", exact: true }).click();
  await expect(form).toBeHidden();
  const row = page.locator(".entity-table-row").filter({ hasText: "Silver compass" });
  await expect(row).toBeVisible();
  await row.click();
  await expect(page.locator(".entity-detail-panel")).toContainText("Points towards the northern archive.");
  await page.getByRole("tab", { name: /^Resource/ }).click();
  await expect(page.locator(".entity-resource-grid img")).toHaveCount(1);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  form = page.locator(".entity-editor-form");
  await form.getByRole("textbox", { name: "Summary", exact: true }).fill("A reviewed compass description.");
  await form.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.locator(".entity-detail-panel")).toContainText("A reviewed compass description.");
  await page.getByRole("tab", { name: "Version History", exact: true }).click();
  await expect.poll(() => page.locator(".object-history-list button").count()).toBeGreaterThanOrEqual(2);
  await page.getByRole("button", { name: "Version Control", exact: true }).click();
  await expect(page.locator(".world-workspace")).toContainText("Silver compass");
  await page.reload();
  await openWorld(page, f.world.name);
  await page.getByRole("button", { name: "Entities", exact: true }).click();
  await row.click();
  await expect(page.locator(".entity-detail-panel")).toContainText("A reviewed compass description.");
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete entity", exact: true }).click();
  await expect(row).toHaveCount(0);
});

test("relationship details, filters, edits and deletion agree with persisted data", stories("US-E4-02", "US-E4-03", "US-E5-03"), async ({ page, request }) => {
  const f = await fixture(request, "RelationshipLifecycle");
  for (const label of ["friend of", "enemy of"]) {
    const response = await request.post(`${apiBase}/relationships`, { headers: f.headers, data: {
      world_id: f.world.id, source_entity_id: f.entities[0].id, target_entity_id: f.entities[1].id, label, description: "Initial connection",
    } });
    expect(response.ok()).toBeTruthy();
  }
  await login(page, f.owner.email);
  await openWorld(page, f.world.name);
  await page.getByRole("button", { name: "Relationships", exact: true }).click();
  await page.getByLabel("Filter relationship label", { exact: true }).selectOption("friend of");
  await expect(page.locator(".relationship-table-row")).toHaveCount(1);
  await page.getByRole("button", { name: "Clear filters", exact: true }).click();
  await page.getByLabel("Sort relationships").selectOption("label-asc");
  await expect(page.locator(".relationship-table-row").first()).toContainText("enemy of");
  await page.getByLabel("Sort relationships").selectOption("label-desc");
  await expect(page.locator(".relationship-table-row").first()).toContainText("friend of");
  await page.locator(".relationship-table-row").filter({ hasText: "friend of" }).click();
  await expect(page.locator(".relationship-inspector")).toContainText("Initial connection");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.locator(".relationship-form").getByRole("textbox", { name: "Description", exact: true }).fill("Browser reviewed connection");
  // The inspector updates optimistically; wait for the actual write before reading persistence.
  const updateResponse = page.waitForResponse(response => response.request().method() === "PATCH"
    && new URL(response.url()).pathname.startsWith("/api/relationships/"));
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  const updated = await updateResponse;
  expect(updated.ok(), await updated.text()).toBeTruthy();
  const savedRelationship = await updated.json();
  expect(savedRelationship.description).toBe("Browser reviewed connection");
  await expect(page.locator(".relationship-inspector")).toContainText("Browser reviewed connection");
  const saved = await jsonGet(request, `/relationships?world_id=${f.world.id}`, f.headers);
  expect(saved.find((r: { label: string }) => r.label === "friend of").description).toBe("Browser reviewed connection");
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  const deleteResponse = page.waitForResponse(response => response.request().method() === "DELETE"
    && new URL(response.url()).pathname === `/api/relationships/${savedRelationship.id}`);
  await page.getByRole("dialog").getByRole("button", { name: "Remove relationship", exact: true }).click();
  expect((await deleteResponse).status()).toBe(204);
  await expect(page.locator(".relationship-table-row")).toHaveCount(1);
  await page.reload();
  await openWorld(page, f.world.name);
  await page.getByRole("button", { name: "Relationships", exact: true }).click();
  await expect(page.locator(".relationship-table-row")).toHaveCount(1);
  await expect(page.locator(".relationship-table-row")).toContainText("enemy of");
});
