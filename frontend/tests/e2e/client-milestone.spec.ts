import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

const apiBase = `${process.env.E2E_BACKEND_URL ?? "http://127.0.0.1:18000"}/api`;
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

test("login and create a world through the real browser", async ({ page, request }) => {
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
  const createdWorld = (await worlds.json()).worlds.find((world: { name: string }) => world.name === worldName);
  expect(createdWorld?.role).toBe("owner");
  expect(createdWorld?.description).toBe("Browser acceptance test");
  await page.getByRole("button", { name: "Logout" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back!" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Welcome back!" })).toBeVisible();
});

test("invitation grants access only after acceptance; decline grants none", async ({ browser, request }) => {
  const owner = await register(request, "Owner");
  const collaborator = await register(request, "Collaborator");
  const declinedUser = await register(request, "Declined");
  const ownerToken = await tokenFor(request, owner.email);
  const worldName = `Invitation ${Date.now()}`;
  const created = await request.post(`${apiBase}/worlds`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
    data: {
      name: worldName,
      description: "Two-user browser test",
      visibility: "private_group",
      co_owner_emails: [collaborator.email, declinedUser.email],
    },
  });
  expect(created.ok(), await created.text()).toBeTruthy();
  const worldId = (await created.json()).id as string;
  const collaboratorToken = await tokenFor(request, collaborator.email);
  const beforeAcceptance = await request.get(`${apiBase}/worlds/${worldId}`, {
    headers: { Authorization: `Bearer ${collaboratorToken}` },
  });
  expect(beforeAcceptance.ok()).toBeFalsy();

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

    const access = await request.get(`${apiBase}/worlds/${worldId}`, {
      headers: { Authorization: `Bearer ${collaboratorToken}` },
    });
    expect(access.ok()).toBeTruthy();
    expect((await access.json()).role).toBe("co_owner");
    await page.reload();
    await page.getByRole("button", { name: "World Management" }).click();
    await expect(page.locator(".worlds-card").filter({ hasText: worldName })).toBeVisible();
  } finally {
    await collaboratorContext.close();
  }

  const declinedContext = await browser.newContext();
  try {
    const page = await declinedContext.newPage();
    await login(page, declinedUser.email);
    await page.locator(".worldforge-nav").getByRole("button", { name: /Notification/i }).click();
    await page.getByRole("button", { name: "Invitations" }).click();
    const invitation = page.locator(".invitation-card").filter({ hasText: worldName });
    await invitation.getByRole("button", { name: "Decline" }).click();
    await expect(invitation.getByText("Declined")).toBeVisible();
    const declinedToken = await tokenFor(request, declinedUser.email);
    const access = await request.get(`${apiBase}/worlds/${worldId}`, {
      headers: { Authorization: `Bearer ${declinedToken}` },
    });
    expect(access.ok()).toBeFalsy();
  } finally {
    await declinedContext.close();
  }
});

test("viewer requests Editor access and owner approves", async ({ browser, request }) => {
  const owner = await register(request, "AccessOwner");
  const viewer = await register(request, "AccessViewer");
  const ownerToken = await tokenFor(request, owner.email);
  const worldName = `Public Editable ${Date.now()}`;
  const created = await request.post(`${apiBase}/worlds`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
    data: { name: worldName, description: "Editor access browser test", visibility: "public_collaborate" },
  });
  expect(created.ok(), await created.text()).toBeTruthy();
  const worldId = (await created.json()).id as string;
  const viewerToken = await tokenFor(request, viewer.email);

  const viewerContext = await browser.newContext();
  const ownerContext = await browser.newContext();
  try {
    const viewerPage = await viewerContext.newPage();
    await login(viewerPage, viewer.email);
    await viewerPage.getByRole("button", { name: "World Management" }).click();
    await viewerPage.locator(".worlds-card").filter({ hasText: worldName }).click();
    await viewerPage.getByRole("button", { name: "Request edit access" }).click();

    const before = await request.get(`${apiBase}/worlds/${worldId}`, {
      headers: { Authorization: `Bearer ${viewerToken}` },
    });
    expect((await before.json()).role).toBe("viewer");

    const ownerPage = await ownerContext.newPage();
    await login(ownerPage, owner.email);
    await ownerPage.locator(".worldforge-nav").getByRole("button", { name: /Notification/i }).click();
    await ownerPage.getByRole("button", { name: "Access Requests" }).click();
    const accessRequest = ownerPage.locator(".request-list-hi-fi article").filter({ hasText: worldName });
    await expect(accessRequest).toContainText(viewer.email);
    await accessRequest.getByRole("button", { name: "Accept" }).click();
    await expect(ownerPage.getByRole("status")).toContainText("Editor request approved.");
    await ownerPage.getByRole("button", { name: "Approved" }).click();
    await expect(accessRequest.getByText("Approved")).toBeVisible();

    const after = await request.get(`${apiBase}/worlds/${worldId}`, {
      headers: { Authorization: `Bearer ${viewerToken}` },
    });
    expect((await after.json()).role).toBe("editor");
  } finally {
    await viewerContext.close();
    await ownerContext.close();
  }
});

test("a relationship created in the browser is persisted in the real graph", async ({ page, request }, testInfo) => {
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
  const locationTypeId = types.find((item) => item.name === "Location")?.id;
  expect(typeId).toBeTruthy();
  const names = ["Alex", "Blair", "Cedar", "Dawn", "Ember", "Fern", "Grove", "Hill", "Isle"].map(name => `${name} ${Date.now()}`);
  const entityIds: string[] = [];
  for (const name of names) {
    const entity = await request.post(`${apiBase}/entities`, {
      headers,
      data: { world_id: worldId, entity_type_id: names.indexOf(name) >= 7 ? locationTypeId : typeId, name, summary: "Graph test entity" },
    });
    expect(entity.ok(), await entity.text()).toBeTruthy();
    entityIds.push((await entity.json()).id);
  }

  for (const [source, target] of [[0, 1], [0, 2], [2, 3], [2, 4], [4, 5]]) {
    const relationship = await request.post(`${apiBase}/relationships`, {
      headers, data: { world_id: worldId, source_entity_id: entityIds[source], target_entity_id: entityIds[target], label: "linked to" },
    });
    expect(relationship.ok(), await relationship.text()).toBeTruthy();
  }

  await login(page, owner.email);
  await page.getByRole("button", { name: "World Management" }).click();
  const worldSearch = page.getByPlaceholder("Search worlds...");
  await worldSearch.fill("no-such-world-search");
  await expect(page.getByText("No worlds found")).toBeVisible();
  await worldSearch.fill(worldName.toUpperCase());
  await page.locator(".worlds-card").filter({ hasText: worldName }).click();
  await page.getByRole("button", { name: "Open World" }).click();
  await page.getByRole("button", { name: "Entities", exact: true }).click();
  const entitySearch = page.getByRole("searchbox", { name: "Search entities by name" });
  await entitySearch.fill(" BLAIR ");
  await expect(page.locator(".entity-table-row")).toHaveCount(1);
  await page.getByLabel("Type", { exact: true }).selectOption(locationTypeId!);
  await expect(page.getByText("No entities found")).toBeVisible();
  await entitySearch.clear();
  await expect(page.locator(".entity-table-row")).toHaveCount(2);
  await page.getByLabel("Sort entities").selectOption("name-asc");
  await expect(page.locator(".entity-table-row").first()).toContainText("Hill");
  await page.getByLabel("Sort entities").selectOption("name-desc");
  await expect(page.locator(".entity-table-row").first()).toContainText("Isle");
  await page.screenshot({ path: testInfo.outputPath("entity-search.png") });
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.locator(".entity-table-row")).toHaveCount(9);
  await page.getByRole("button", { name: "Relationships", exact: true }).click();
  const relationshipSearch = page.getByRole("searchbox", { name: "Search by entity name or relationship label" });
  await relationshipSearch.fill("Blair");
  await expect(page.locator(".relationship-table-row")).toHaveCount(1);
  await relationshipSearch.fill("linked to");
  await expect(page.locator(".relationship-table-row")).toHaveCount(5);
  await page.getByRole("button", { name: "World Overview" }).click();
  const preview = page.locator(".knowledge-graph-panel--preview");
  await expect(preview.locator(".knowledge-graph-canvas")).toHaveAttribute("data-empty", "false");
  for (const height of [1000, 720]) {
    await page.setViewportSize({ width: 1440, height });
    await expect.poll(async () => preview.evaluate(panel => {
      const surface = panel.querySelector(".knowledge-graph-surface")!.getBoundingClientRect();
      const canvas = panel.querySelector(".knowledge-graph-canvas")!.getBoundingClientRect();
      return Math.abs(panel.getBoundingClientRect().bottom - surface.bottom)
        + Math.abs(surface.height - canvas.height);
    })).toBeLessThan(5);
  }
  await page.screenshot({ path: testInfo.outputPath("overview.png") });
  await page.getByRole("button", { name: /Open full graph/ }).click();
  const graph = page.locator(".knowledge-graph-panel--full");
  await expect(graph.locator(".knowledge-graph-canvas")).toHaveAttribute("data-empty", "false");
  await graph.getByRole("button", { name: "Adaptive layout" }).click();
  const layoutRatio = () => page.evaluate((id) => {
    const points = Object.values(JSON.parse(localStorage.getItem(`worldforge.graph-layout.${id}`) || "{}")) as { x: number; y: number }[];
    return (Math.max(...points.map(p => p.x)) - Math.min(...points.map(p => p.x)))
      / (Math.max(...points.map(p => p.y)) - Math.min(...points.map(p => p.y)));
  }, worldId);
  await expect.poll(layoutRatio).toBeGreaterThan(2);
  await graph.getByRole("button", { name: "Enter fullscreen" }).click();
  await expect(graph.getByRole("button", { name: "Exit fullscreen" })).toBeVisible();
  await expect.poll(() => graph.locator(".knowledge-graph-canvas").evaluate(canvas =>
    Math.abs(canvas.getBoundingClientRect().height - window.innerHeight),
  )).toBeLessThan(5);
  await graph.getByRole("button", { name: "Exit fullscreen" }).click();
  await expect(graph.getByRole("button", { name: "Enter fullscreen" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("full-graph.png") });
  const form = graph.locator(".knowledge-graph-create");
  await expect(form.getByLabel("Source")).toHaveCount(0);
  await form.getByRole("button", { name: "New relationship" }).click();
  await form.getByLabel("Source").selectOption({ label: `${names[0]} · Character` });
  await form.getByLabel("Target").selectOption({ label: `${names[1]} · Character` });
  const label = `knows ${Date.now()}`;
  await form.getByLabel("Relationship label", { exact: true }).selectOption({ label: "Custom relationship…" });
  await form.getByLabel("Custom relationship label").fill(label);
  await form.getByRole("button", { name: "Create relationship" }).click();
  await expect(form.getByText("Relationship created.", { exact: true })).toBeVisible();

  const graphResponse = await request.get(`${apiBase}/worlds/${worldId}/graph`, { headers });
  expect(graphResponse.ok()).toBeTruthy();
  const graphData = await graphResponse.json() as { edges: { label: string }[] };
  expect(graphData.edges.some((edge) => edge.label === label)).toBeTruthy();
  await form.getByLabel("Relationship label", { exact: true }).selectOption("friend of");
  await form.getByRole("button", { name: "Create relationship" }).click();
  await expect(form.getByText("Relationship created.", { exact: true })).toBeVisible();
  const saved = await request.get(`${apiBase}/worlds/${worldId}/graph`, { headers });
  expect((await saved.json()).edges.some((edge: { label: string }) => edge.label === "friend of")).toBeTruthy();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(layoutRatio).toBeLessThan(1);
  await expect(form.getByRole("button", { name: "Create relationship" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThan(2);
  await page.screenshot({ path: testInfo.outputPath("mobile-graph.png"), fullPage: true });
});

test("an owner creates a discussion and posts a reply", async ({ page, request }) => {
  const owner = await register(request, "ForumOwner");
  const token = await tokenFor(request, owner.email);
  const worldName = `Forum World ${Date.now()}`;
  const created = await request.post(`${apiBase}/worlds`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { name: worldName, description: "Forum browser test", visibility: "private" },
  });
  expect(created.ok(), await created.text()).toBeTruthy();

  await login(page, owner.email);
  await page.getByRole("button", { name: "World Management" }).click();
  await page.locator(".worlds-card").filter({ hasText: worldName }).click();
  await page.getByRole("button", { name: "Open World" }).click();
  await page.getByRole("button", { name: "Forum" }).click();
  await page.locator(".forum-toolbar").getByRole("button", { name: "New Post" }).click();
  const form = page.locator(".forum-create-form");
  const title = `Lore discussion ${Date.now()}`;
  await form.getByLabel("Title").fill(title);
  await form.getByLabel("Opening post").fill("How should this world begin?");
  await form.getByRole("button", { name: "Create discussion" }).click();
  await expect(page.locator(".forum-thread-header").getByRole("heading", { name: title })).toBeVisible();
  await page.getByLabel("Add a reply").fill("Start with the northern city.");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.locator(".forum-posts")).toContainText("Start with the northern city.");
  const response = page.locator(".forum-post").filter({ hasText: "Start with the northern city." });
  await response.getByRole("button", { name: "Reply", exact: true }).click();
  await response.getByRole("textbox").fill("What should we call it?");
  await response.getByRole("button", { name: "Send reply" }).click();
  const followUp = page.locator(".forum-reply-children").getByText("What should we call it?", { exact: true });
  await expect(followUp).toBeVisible();
  await response.getByRole("button", { name: "Hide 1 reply" }).click();
  await expect(followUp).toBeHidden();
  await response.getByRole("button", { name: "Show 1 reply" }).click();
  await expect(followUp).toBeVisible();

});

test("an owner reviews and merges another user's pending proposal", async ({ page, request }) => {
  const owner = await register(request, "ProposalOwner");
  const editor = await register(request, "ProposalEditor");
  const ownerToken = await tokenFor(request, owner.email);
  const editorToken = await tokenFor(request, editor.email);
  const ownerHeaders = { Authorization: `Bearer ${ownerToken}` };
  const editorHeaders = { Authorization: `Bearer ${editorToken}` };
  const worldName = `Proposal World ${Date.now()}`;
  const created = await request.post(`${apiBase}/worlds`, {
    headers: ownerHeaders,
    data: { name: worldName, description: "Proposal browser test", visibility: "private_group", editor_emails: [editor.email] },
  });
  expect(created.ok(), await created.text()).toBeTruthy();
  const worldId = (await created.json()).id as string;
  const access = await request.get(`${apiBase}/worlds/${worldId}/access`, { headers: ownerHeaders });
  expect(access.ok()).toBeTruthy();
  const invitation = (await access.json()).pending_invitations.find((item: { email: string }) => item.email === editor.email);
  expect(invitation).toBeTruthy();
  const accepted = await request.post(`${apiBase}/notifications/invitations/${invitation.id}/respond`, {
    headers: editorHeaders,
    data: { decision: "accepted" },
  });
  expect(accepted.ok(), await accepted.text()).toBeTruthy();
  const types = await request.get(`${apiBase}/worlds/${worldId}/entity-types`, { headers: ownerHeaders });
  const typeId = (await types.json() as { id: string; name: string }[]).find((item) => item.name === "Character")?.id;
  expect(typeId).toBeTruthy();
  const entityName = `Review Target ${Date.now()}`;
  const initialSummary = "Original account of the journey.";
  const revisedSummary = "Reviewed account of the northern journey.";
  const entity = await request.post(`${apiBase}/entities`, {
    headers: ownerHeaders,
    data: { world_id: worldId, entity_type_id: typeId, name: entityName, summary: initialSummary },
  });
  expect(entity.ok(), await entity.text()).toBeTruthy();
  const entityId = (await entity.json()).id as string;
  const proposal = await request.post(`${apiBase}/proposals/entities`, {
    headers: editorHeaders,
    data: { world_id: worldId, entity_id: entityId, entity_type_id: typeId, name: entityName, summary: revisedSummary, body: "", attributes: {} },
  });
  expect(proposal.ok(), await proposal.text()).toBeTruthy();
  expect((await proposal.json()).status).toBe("pending");
  const before = await request.get(`${apiBase}/entities/${entityId}`, { headers: ownerHeaders });
  expect((await before.json()).summary).toBe(initialSummary);

  await login(page, owner.email);
  await page.getByRole("button", { name: "World Management" }).click();
  await page.locator(".worlds-card").filter({ hasText: worldName }).click();
  await page.getByRole("button", { name: "Open World" }).click();
  await page.getByRole("button", { name: "Pull Request" }).click();
  await page.locator(".request-table-row").filter({ hasText: entityName }).click();
  const detail = page.locator(".request-detail-panel");
  await expect(detail).toContainText(editor.displayName);
  await expect(detail).toContainText(revisedSummary);
  await detail.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByRole("alert")).toContainText("Proposal approved and merged.");
  await expect.poll(async () => {
    const response = await request.get(`${apiBase}/entities/${entityId}`, { headers: ownerHeaders });
    return (await response.json()).summary;
  }).toBe(revisedSummary);
});

test("a generated draft is reviewed before adoption", async ({ page, request }) => {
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
