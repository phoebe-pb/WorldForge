import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

const apiBase = `${process.env.E2E_BACKEND_URL ?? "http://127.0.0.1:8000"}/api`;
const password = "DemoPassword123";

async function register(request: APIRequestContext, label: string) {
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const email = `e2e-${unique}@example.com`;
  const response = await request.post(`${apiBase}/auth/register`, {
    data: { email, display_name: `${label}-${unique}`, password },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  return { email, displayName: `${label}-${unique}` };
}

async function login(page: Page, email: string) {
  await page.goto("/");
  await page.getByRole("textbox", { name: "Email address" }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.locator("#auth-form").getByRole("button", { name: "Login" }).click();
  await expect(page.getByRole("heading", { name: /Welcome back/ })).toBeVisible();
}

async function tokenFor(request: APIRequestContext, email: string) {
  const response = await request.post(`${apiBase}/auth/login`, { data: { email, password } });
  expect(response.ok(), await response.text()).toBeTruthy();
  return (await response.json()).access_token as string;
}

test("US-E1-02 / US-E2-01: login and create a world through the real browser", async ({ page, request }) => {
  const owner = await register(request, "Owner");
  await login(page, owner.email);
  const worldName = `E2E World ${Date.now()}`;
  await page.getByRole("button", { name: "Create New World" }).first().click();
  const dialog = page.locator(".create-world-modal");
  await dialog.getByLabel("World Name").fill(worldName);
  await dialog.getByLabel("World Description").fill("Browser acceptance test");
  await dialog.getByRole("button", { name: "Create World" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("heading", { name: worldName })).toBeVisible();

  const token = await tokenFor(request, owner.email);
  const worlds = await request.get(`${apiBase}/worlds`, { headers: { Authorization: `Bearer ${token}` } });
  expect(worlds.ok()).toBeTruthy();
  expect(JSON.stringify(await worlds.json())).toContain(worldName);
});

test("US-E6-04 / US-E6-09: invited user accepts and gains co-owner access", async ({ browser, request }) => {
  const owner = await register(request, "Owner");
  const collaborator = await register(request, "Collaborator");
  const ownerToken = await tokenFor(request, owner.email);
  const worldName = `Invitation ${Date.now()}`;
  const created = await request.post(`${apiBase}/worlds`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
    data: {
      name: worldName,
      description: "Two-user browser test",
      visibility: "private_group",
      co_owner_emails: [collaborator.email],
    },
  });
  expect(created.ok(), await created.text()).toBeTruthy();
  const worldId = (await created.json()).id as string;

  const collaboratorContext = await browser.newContext();
  try {
    const page = await collaboratorContext.newPage();
    await login(page, collaborator.email);
    await page.locator(".worldforge-nav").getByRole("button", { name: /Notification/i }).click();
    await page.getByRole("button", { name: "Invitations" }).click();
    const invitation = page.locator(".invitation-card").filter({ hasText: worldName });
    await expect(invitation).toBeVisible();
    await invitation.getByRole("button", { name: "Accept" }).click();
    await expect(invitation.getByText("Accepted")).toBeVisible();

    const collaboratorToken = await tokenFor(request, collaborator.email);
    const access = await request.get(`${apiBase}/worlds/${worldId}`, {
      headers: { Authorization: `Bearer ${collaboratorToken}` },
    });
    expect(access.ok()).toBeTruthy();
    expect((await access.json()).role).toBe("co_owner");
  } finally {
    await collaboratorContext.close();
  }
});

test("US-E4-01 / US-E4-04: a relationship created in the browser refreshes the real graph", async ({ page, request }) => {
  const owner = await register(request, "GraphOwner");
  const token = await tokenFor(request, owner.email);
  const headers = { Authorization: `Bearer ${token}` };
  const worldName = `Graph World ${Date.now()}`;
  const created = await request.post(`${apiBase}/worlds`, {
    headers,
    data: { name: worldName, description: "Graph browser test", visibility: "private" },
  });
  expect(created.ok(), await created.text()).toBeTruthy();
  const worldId = (await created.json()).id as string;
  const typesResponse = await request.get(`${apiBase}/worlds/${worldId}/entity-types`, { headers });
  expect(typesResponse.ok()).toBeTruthy();
  const types = await typesResponse.json() as { id: string; name: string }[];
  const typeId = types.find((item) => item.name === "Character")?.id;
  expect(typeId).toBeTruthy();
  const names = [`Alex ${Date.now()}`, `Blair ${Date.now()}`];
  for (const name of names) {
    const entity = await request.post(`${apiBase}/entities`, {
      headers,
      data: { world_id: worldId, entity_type_id: typeId, name, summary: "Graph test entity" },
    });
    expect(entity.ok(), await entity.text()).toBeTruthy();
  }

  await login(page, owner.email);
  await page.getByRole("button", { name: "World Management" }).click();
  await page.locator(".worlds-card").filter({ hasText: worldName }).click();
  await page.getByRole("button", { name: "Open World" }).click();
  await page.getByRole("button", { name: /Open full graph/ }).click();
  const graph = page.locator(".knowledge-graph-panel--full");
  await expect(graph.locator(".knowledge-graph-canvas")).toHaveAttribute("data-empty", "false");
  const form = graph.locator(".knowledge-graph-create");
  await form.getByLabel("Source").selectOption({ label: `${names[0]} · Character` });
  await form.getByLabel("Target").selectOption({ label: `${names[1]} · Character` });
  const label = `knows ${Date.now()}`;
  await form.getByLabel("Relationship label").fill(label);
  await form.getByRole("button", { name: "Create relationship" }).click();
  await expect(form.getByText("Relationship created. The graph has been refreshed.")).toBeVisible();

  const graphResponse = await request.get(`${apiBase}/worlds/${worldId}/graph`, { headers });
  expect(graphResponse.ok()).toBeTruthy();
  const graphData = await graphResponse.json() as { edges: { label: string }[] };
  expect(graphData.edges.some((edge) => edge.label === label)).toBeTruthy();
});

test("US-E8-01–04: a generated draft is reviewed before adoption", async ({ page, request }) => {
  test.skip(!process.env.E2E_AI_ENABLED, "Requires an explicitly configured real AI provider and model");
  test.setTimeout(240_000);
  const owner = await register(request, "AIOwner");
  const token = await tokenFor(request, owner.email);
  const headers = { Authorization: `Bearer ${token}` };
  const worldName = `AI World ${Date.now()}`;
  const created = await request.post(`${apiBase}/worlds`, {
    headers,
    data: { name: worldName, description: "AI adoption browser test", visibility: "private" },
  });
  expect(created.ok(), await created.text()).toBeTruthy();
  const worldId = (await created.json()).id as string;
  const typesResponse = await request.get(`${apiBase}/worlds/${worldId}/entity-types`, { headers });
  const typeId = (await typesResponse.json() as { id: string; name: string }[]).find((item) => item.name === "Character")?.id;
  const originalSummary = "A cautious explorer.";
  const entityResponse = await request.post(`${apiBase}/entities`, {
    headers,
    data: { world_id: worldId, entity_type_id: typeId, name: "Alex", summary: originalSummary },
  });
  expect(entityResponse.ok(), await entityResponse.text()).toBeTruthy();
  const entityId = (await entityResponse.json()).id as string;

  await login(page, owner.email);
  await page.getByRole("button", { name: "World Management" }).click();
  await page.locator(".worlds-card").filter({ hasText: worldName }).click();
  await page.getByRole("button", { name: "Open World" }).click();
  await page.getByRole("button", { name: "AI Assistant" }).click();
  await page.getByRole("button", { name: "Improve an existing entity" }).click();
  await page.getByLabel("Entity to improve").selectOption({ label: "Alex" });
  await page.getByLabel("What would you like to create or improve?").fill("Write one short sentence about Alex's journey.");
  await page.getByRole("button", { name: "Generate draft" }).click();
  await expect(page.getByRole("heading", { name: "Edit draft" })).toBeVisible({ timeout: 200_000 });

  const before = await request.get(`${apiBase}/entities/${entityId}`, { headers });
  expect((await before.json()).summary).toBe(originalSummary);
  const reviewedSummary = "Alex crossed the northern pass after reviewing the AI suggestion.";
  await page.getByLabel("Proposed summary").fill(reviewedSummary);
  await page.getByRole("button", { name: "Save to world" }).click();
  await expect.poll(async () => {
    const response = await request.get(`${apiBase}/entities/${entityId}`, { headers });
    return (await response.json()).summary;
  }).toBe(reviewedSummary);
});
