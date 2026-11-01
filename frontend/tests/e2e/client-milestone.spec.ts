import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { stories } from "./support";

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
  await expect(page.getByRole("button", { name: "Logout", exact: true })).toBeVisible();
  await expect(page.locator(".dashboard-stat").first()).toBeVisible();
}

async function tokenFor(request: APIRequestContext, email: string) {
  const response = await request.post(`${apiBase}/auth/login`, { data: { email, password } });
  expect(response.ok(), await response.text()).toBeTruthy();
  return (await response.json()).access_token as string;
}

async function openWorld(page: Page, name: string) {
  await page.getByRole("button", { name: "World Management", exact: true }).click();
  await page.getByPlaceholder("Search worlds...").fill(name);
  await page.locator(".worlds-card").filter({ hasText: name }).click();
  await page.getByRole("button", { name: "Open World", exact: true }).click();
}

async function versionFixture(request: APIRequestContext, role: "owner" | "co_owner" | "editor") {
  const owner = await register(request, "HistoryOwner");
  const actor = role === "owner" ? owner : await register(request, "HistoryCollaborator");
  const ownerHeaders = { Authorization: `Bearer ${await tokenFor(request, owner.email)}` };
  const actorHeaders = role === "owner" ? ownerHeaders : { Authorization: `Bearer ${await tokenFor(request, actor.email)}` };
  const worldName = `History ${role} ${Date.now()}`;
  const response = await request.post(`${apiBase}/worlds`, { headers: ownerHeaders, data: {
    name: worldName, description: "Object recovery acceptance fixture", visibility: "private_group",
    ...(role === "co_owner" ? { co_owner_emails: [actor.email] } : role === "editor" ? { editor_emails: [actor.email] } : {}),
  } });
  expect(response.ok(), await response.text()).toBeTruthy();
  const world = await response.json();
  if (role !== "owner") {
    const access = await request.get(`${apiBase}/worlds/${world.id}/access`, { headers: ownerHeaders });
    expect(access.ok(), await access.text()).toBeTruthy();
    const invite = (await access.json()).pending_invitations.find((item: { email: string }) => item.email === actor.email);
    expect(invite).toBeTruthy();
    const accepted = await request.post(`${apiBase}/notifications/invitations/${invite.id}/respond`, {
      headers: actorHeaders, data: { decision: "accepted" },
    });
    expect(accepted.ok(), await accepted.text()).toBeTruthy();
  }
  const types = await request.get(`${apiBase}/worlds/${world.id}/entity-types`, { headers: ownerHeaders });
  expect(types.ok()).toBeTruthy();
  const typeId = (await types.json())[0].id as string;
  const create = async (name: string, summary: string) => {
    const result = await request.post(`${apiBase}/entities`, { headers: ownerHeaders, data: {
      world_id: world.id, entity_type_id: typeId, name, summary,
    } });
    expect(result.ok(), await result.text()).toBeTruthy();
    return result.json();
  };
  const target = await create("History target", "Original northern route.");
  const unrelated = await create("Unaffected neighbour", "Southern route remains unchanged.");
  const updated = await request.patch(`${apiBase}/entities/${target.id}`, { headers: ownerHeaders, data: {
    entity_type_id: typeId, name: target.name, summary: "Current northern route.",
  } });
  expect(updated.ok(), await updated.text()).toBeTruthy();
  const versions = await request.get(`${apiBase}/entities/${target.id}/versions`, { headers: ownerHeaders });
  const firstVersion = (await versions.json()).find((item: { version_no: number }) => item.version_no === 1);
  return { owner, actor, ownerHeaders, actorHeaders, world, target, unrelated, typeId, firstVersion };
}

for (const role of ["owner", "co_owner"] as const) {
  test(`${role} compares object versions, rolls back and recovers deleted content without changing neighbours`, stories("US-E7-01", "US-E7-02", "US-E7-03", "US-E7-04"), async ({ page, request }) => {
    const f = await versionFixture(request, role);
    const linkResponse = await request.post(`${apiBase}/relationships`, { headers: f.ownerHeaders, data: {
      world_id: f.world.id, source_entity_id: f.target.id, target_entity_id: f.unrelated.id, label: "knows",
    } });
    expect(linkResponse.ok(), await linkResponse.text()).toBeTruthy();
    const link = await linkResponse.json();
    await login(page, f.actor.email);
    await openWorld(page, f.world.name);
    await page.getByRole("button", { name: "Entities", exact: true }).click();
    await page.locator(".entity-table-row").filter({ hasText: f.target.name }).click();
    await page.getByRole("tab", { name: "Version History", exact: true }).click();
    await page.locator(".object-history-list").getByRole("button", { name: /^Version 1 / }).click();
    await page.getByLabel("Compare from").selectOption({ label: "Version 2" });
    await expect(page.locator(".object-version-diffs")).toContainText("Original northern route.");
    await expect(page.locator(".object-version-diffs")).toContainText("Current northern route.");
    await page.getByRole("button", { name: "Roll back only this entity", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Roll back entity", exact: true }).click();
    await expect(page.getByText("Rolled back only this entity to version 1. A new version was recorded.")).toBeVisible();
    const rolled = await request.get(`${apiBase}/entities/${f.target.id}`, { headers: f.ownerHeaders });
    expect(await rolled.json()).toMatchObject({ summary: f.target.summary, current_version: 3 });
    const afterRollback = await request.get(`${apiBase}/entities/${f.target.id}/versions`, { headers: f.ownerHeaders });
    expect((await afterRollback.json())[0]).toMatchObject({ action_type: "rollback", rollback_target_version_id: f.firstVersion.id });

    await page.getByRole("tab", { name: "Overview", exact: true }).click();
    await page.getByRole("button", { name: "Remove", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete entity", exact: true }).click();
    await expect(page.getByRole("status")).toContainText(`Deleted entity "${f.target.name}".`);
    expect((await request.get(`${apiBase}/relationships/${link.id}`, { headers: f.ownerHeaders })).status()).toBe(404);
    await page.getByRole("button", { name: "Version Control", exact: true }).click();
    const recovery = page.locator(".deleted-object-recovery");
    await recovery.locator("article").filter({ hasText: f.target.name }).getByRole("button", { name: "Restore", exact: true }).click();
    await expect(page.getByText(`Restored ${f.target.name} as a new entity version.`)).toBeVisible();
    await recovery.locator("article").filter({ hasText: "knows" }).getByRole("button", { name: "Restore", exact: true }).click();
    await expect(page.getByText("Restored relationship knows as a new version.")).toBeVisible();
    expect(await (await request.get(`${apiBase}/entities/${f.unrelated.id}`, { headers: f.ownerHeaders })).json()).toEqual(f.unrelated);
    expect(await (await request.get(`${apiBase}/entities/${f.target.id}`, { headers: f.ownerHeaders })).json()).toMatchObject({ summary: f.target.summary, current_version: 5 });
    const graph = await (await request.get(`${apiBase}/worlds/${f.world.id}/graph`, { headers: f.ownerHeaders })).json();
    expect(graph.nodes.map((node: { id: string }) => node.id)).toContain(f.target.id);
    expect(graph.edges.map((edge: { id: string }) => edge.id)).toContain(link.id);
    await page.reload();
    await openWorld(page, f.world.name);
    await page.getByRole("button", { name: "Entities", exact: true }).click();
    await expect(page.locator(".entity-table-row").filter({ hasText: f.target.name })).toBeVisible();
    await page.getByRole("button", { name: "Relationships", exact: true }).click();
    await expect(page.locator(".relationship-table-row").filter({ hasText: "knows" })).toBeVisible();
  });
}

for (const decision of ["approved", "rejected"] as const) {
  test(`Editor rollback remains a proposal until the owner decides ${decision}`, stories("US-E7-04", "US-E7-05"), async ({ page, browser, request }) => {
    const f = await versionFixture(request, "editor");
    const denied = await request.post(`${apiBase}/entities/${f.target.id}/versions/${f.firstVersion.id}/rollback`, { headers: f.actorHeaders });
    expect(denied.status()).toBe(403);
    await login(page, f.actor.email);
    await openWorld(page, f.world.name);
    await page.getByRole("button", { name: "Entities", exact: true }).click();
    await page.locator(".entity-table-row").filter({ hasText: f.target.name }).click();
    await page.getByRole("tab", { name: "Version History", exact: true }).click();
    await page.locator(".object-history-list").getByRole("button", { name: /^Version 1 / }).click();
    await page.getByRole("button", { name: "Propose rollback of this entity", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Submit rollback proposal", exact: true }).click();
    await expect(page.getByText("Rollback to version 1 was submitted for owner review.")).toBeVisible();
    const current = await (await request.get(`${apiBase}/entities/${f.target.id}`, { headers: f.ownerHeaders })).json();
    expect(current).toMatchObject({ summary: "Current northern route.", current_version: 2 });
    const proposalsResponse = await request.get(`${apiBase}/worlds/${f.world.id}/proposals`, { headers: f.ownerHeaders });
    expect(proposalsResponse.ok(), await proposalsResponse.text()).toBeTruthy();
    const proposals = await proposalsResponse.json();
    expect(proposals).toHaveLength(1);
    expect(proposals[0]).toMatchObject({ status: "pending", action_type: "rollback", entity_id: f.target.id });
    const ownerContext = await browser.newContext();
    try {
      const ownerPage = await ownerContext.newPage();
      await login(ownerPage, f.owner.email);
      await openWorld(ownerPage, f.world.name);
      await ownerPage.getByRole("button", { name: "Pull Request", exact: true }).click();
      await ownerPage.locator(".request-table-row").filter({ hasText: f.target.name }).click();
      await ownerPage.locator(".request-detail-panel").getByRole("button", { name: decision === "approved" ? "Approve" : "Reject", exact: true }).click();
      await expect(ownerPage.getByRole("alert")).toContainText(decision === "approved" ? "Proposal approved and merged." : "Proposal rejected.");
      const final = await (await request.get(`${apiBase}/entities/${f.target.id}`, { headers: f.ownerHeaders })).json();
      if (decision === "approved") expect(final).toMatchObject({ summary: f.target.summary, current_version: 3 });
      else expect(final).toEqual(current);
      expect(await (await request.get(`${apiBase}/entities/${f.unrelated.id}`, { headers: f.ownerHeaders })).json()).toEqual(f.unrelated);
    } finally { await ownerContext.close(); }
  });
}

for (const decision of ["approved", "rejected"] as const) {
  test(`a stale proposal conflict preserves current content until the resolved change is ${decision}`, stories("US-E7-06"), async ({ page, request }) => {
    const f = await versionFixture(request, "editor");
    const submitted = await request.post(`${apiBase}/proposals/entities`, { headers: f.actorHeaders, data: {
      world_id: f.world.id, entity_id: f.target.id, entity_type_id: f.typeId,
      name: f.target.name, summary: "Proposed northern route.", body: "", attributes: {},
    } });
    expect(submitted.ok(), await submitted.text()).toBeTruthy();
    const proposal = await submitted.json();
    const ownerChange = await request.patch(`${apiBase}/entities/${f.target.id}`, { headers: f.ownerHeaders, data: {
      entity_type_id: f.typeId, name: f.target.name, summary: "Concurrent northern route.",
    } });
    expect(ownerChange.ok(), await ownerChange.text()).toBeTruthy();
    const current = await ownerChange.json();
    const beforeVersions = await (await request.get(`${apiBase}/entities/${f.target.id}/versions`, { headers: f.ownerHeaders })).json();
    await login(page, f.owner.email);
    await openWorld(page, f.world.name);
    await page.getByRole("button", { name: "Pull Request", exact: true }).click();
    const row = page.locator(".request-table-row").filter({ hasText: f.target.name });
    await expect(row).toContainText("Has conflicts");
    await row.click();
    const detail = page.locator(".request-detail-panel");
    // A known conflict must be resolved before an approval action is offered.
    await expect(detail.getByRole("button", { name: "Approve", exact: true })).toHaveCount(0);
    await detail.getByRole("button", { name: "Resolve Conflict", exact: true }).click();
    await expect(detail.getByRole("button", { name: "Approve", exact: true })).toHaveCount(0);
    expect(await (await request.get(`${apiBase}/entities/${f.target.id}`, { headers: f.ownerHeaders })).json()).toEqual(current);
    expect(await (await request.get(`${apiBase}/entities/${f.target.id}/versions`, { headers: f.ownerHeaders })).json()).toEqual(beforeVersions);
    await expect(detail.locator(".proposal-merge-base")).toContainText("Current northern route.");
    await expect(detail.locator(".proposal-merge-side.current")).toContainText("Concurrent northern route.");
    await expect(detail.locator(".proposal-merge-side.proposed")).toContainText("Proposed northern route.");
    await detail.getByLabel("Merged Summary", { exact: true }).fill("Reviewed final route.");
    await detail.getByRole("button", { name: "Save resolution", exact: true }).click();
    await expect(page.getByText("Conflict resolution saved. Review the result, then approve to merge.")).toBeVisible();
    expect(await (await request.get(`${apiBase}/entities/${f.target.id}`, { headers: f.ownerHeaders })).json()).toEqual(current);
    expect(await (await request.get(`${apiBase}/entities/${f.target.id}/versions`, { headers: f.ownerHeaders })).json()).toEqual(beforeVersions);
    await detail.getByRole("button", { name: decision === "approved" ? "Approve" : "Reject", exact: true }).click();
    await expect(page.getByText(decision === "approved" ? "Proposal approved and merged." : "Proposal rejected.", { exact: true })).toBeVisible();
    const final = await (await request.get(`${apiBase}/entities/${f.target.id}`, { headers: f.ownerHeaders })).json();
    const afterVersions = await (await request.get(`${apiBase}/entities/${f.target.id}/versions`, { headers: f.ownerHeaders })).json();
    if (decision === "approved") {
      expect(final).toMatchObject({ summary: "Reviewed final route.", current_version: current.current_version + 1 });
      expect(afterVersions).toHaveLength(Math.min(3, beforeVersions.length + 1));
      expect(afterVersions[0]).toMatchObject({
        version_no: current.current_version + 1,
        action_type: "update",
        commit_source: "approved_proposal",
        snapshot: { summary: "Reviewed final route." },
      });
      expect(afterVersions.slice(1)).toEqual(beforeVersions.slice(0, 2));
    } else {
      expect(final).toEqual(current);
      expect(afterVersions).toEqual(beforeVersions);
    }
    expect(await (await request.get(`${apiBase}/proposals/entities/${proposal.id}`, { headers: f.ownerHeaders })).json()).toMatchObject({ status: decision });
    expect(await (await request.get(`${apiBase}/entities/${f.unrelated.id}`, { headers: f.ownerHeaders })).json()).toEqual(f.unrelated);
  });
}

for (const change of ["demoted", "removed"] as const) {
  test(`a ${change} co-owner cannot approve from a page opened before access changed`, stories("US-E6-05"), async ({ page, request }) => {
    const f = await versionFixture(request, "co_owner");
    const contributed = await request.post(`${apiBase}/entities`, { headers: f.actorHeaders, data: {
      world_id: f.world.id, entity_type_id: f.typeId,
      name: "Former co-owner contribution", summary: "Keep this contribution after access changes.",
    } });
    expect(contributed.ok(), await contributed.text()).toBeTruthy();
    const contribution = await contributed.json();
    expect(contribution.created_by_name).toBe(f.actor.displayName);
    const editor = await register(request, "AccessChangeEditor");
    const editorHeaders = { Authorization: `Bearer ${await tokenFor(request, editor.email)}` };
    const invited = await request.put(`${apiBase}/worlds/${f.world.id}/access`, {
      headers: f.ownerHeaders, data: {
        visibility: "private_group", viewer_emails: [], editor_emails: [editor.email], co_owner_emails: [f.actor.email],
      },
    });
    expect(invited.ok(), await invited.text()).toBeTruthy();
    const access = await request.get(`${apiBase}/worlds/${f.world.id}/access`, { headers: f.ownerHeaders });
    const invitation = (await access.json()).pending_invitations.find((item: { email: string }) => item.email === editor.email);
    expect(invitation).toBeTruthy();
    const accepted = await request.post(`${apiBase}/notifications/invitations/${invitation.id}/respond`, {
      headers: editorHeaders, data: { decision: "accepted" },
    });
    expect(accepted.ok(), await accepted.text()).toBeTruthy();
    const submitted = await request.post(`${apiBase}/proposals/entities`, { headers: editorHeaders, data: {
      world_id: f.world.id, entity_id: f.target.id, entity_type_id: f.typeId,
      name: f.target.name, summary: "This pending change must not be merged by a former co-owner.",
    } });
    expect(submitted.ok(), await submitted.text()).toBeTruthy();
    const proposal = await submitted.json();
    await login(page, f.actor.email);
    await openWorld(page, f.world.name);
    await page.getByRole("button", { name: "Pull Request", exact: true }).click();
    await page.locator(".request-table-row").filter({ hasText: f.target.name }).click();
    const approve = page.locator(".request-detail-panel").getByRole("button", { name: "Approve", exact: true });
    await expect(approve).toBeEnabled();

    // Keep this browser page and JWT unchanged while the Owner changes the
    // actual membership. Authorization must be checked at the next write.
    const changed = await request.put(`${apiBase}/worlds/${f.world.id}/access`, {
      headers: f.ownerHeaders, data: {
        visibility: "private_group", viewer_emails: [], co_owner_emails: [],
        editor_emails: change === "demoted" ? [editor.email, f.actor.email] : [editor.email],
      },
    });
    expect(changed.ok(), await changed.text()).toBeTruthy();
    const current = await (await request.get(`${apiBase}/entities/${f.target.id}`, { headers: f.ownerHeaders })).json();
    const historyPath = `${apiBase}/entities/${f.target.id}/versions`;
    const history = await (await request.get(historyPath, { headers: f.ownerHeaders })).json();
    const auditPath = `${apiBase}/worlds/${f.world.id}/versions`;
    const audit = await (await request.get(auditPath, { headers: f.ownerHeaders })).json();
    // The stale token also loses write access at the API boundary. The open
    // browser then receives the role update without reloading its document.
    const rejected = await request.post(`${apiBase}/proposals/entities/${proposal.id}/review`, {
      headers: f.actorHeaders, data: { decision: "approved" },
    });
    expect(rejected.status()).toBe(403);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(approve).toHaveCount(0);
    expect(await (await request.get(`${apiBase}/proposals/entities/${proposal.id}`, { headers: f.ownerHeaders })).json()).toMatchObject({ status: "pending" });
    expect(await (await request.get(`${apiBase}/entities/${f.target.id}`, { headers: f.ownerHeaders })).json()).toEqual(current);
    expect(await (await request.get(`${apiBase}/entities/${f.unrelated.id}`, { headers: f.ownerHeaders })).json()).toEqual(f.unrelated);
    expect(await (await request.get(historyPath, { headers: f.ownerHeaders })).json()).toEqual(history);
    expect(await (await request.get(auditPath, { headers: f.ownerHeaders })).json()).toEqual(audit);
    expect(await (await request.get(`${apiBase}/entities/${contribution.id}`, { headers: f.ownerHeaders })).json()).toEqual(contribution);

    if (change === "demoted") {
      await expect(page.getByRole("button", { name: "Version Control", exact: true })).toHaveCount(0);
      await page.getByRole("button", { name: "Pull Request", exact: true }).click();
      await expect(page.locator(".request-detail-panel").getByRole("button", { name: "Approve", exact: true })).toHaveCount(0);
      const detail = await request.get(`${apiBase}/worlds/${f.world.id}`, { headers: f.actorHeaders });
      expect(await detail.json()).toMatchObject({ role: "editor" });
    } else {
      await page.getByRole("button", { name: "World Management", exact: true }).click();
      await page.getByPlaceholder("Search worlds...").fill(f.world.name);
      await expect(page.locator(".worlds-card").filter({ hasText: f.world.name })).toHaveCount(0);
      expect((await request.get(`${apiBase}/worlds/${f.world.id}`, { headers: f.actorHeaders })).status()).toBe(403);
    }
  });
}

test("login and create a world through the real browser", stories("US-E1-02", "US-E2-01"), async ({ page, request }) => {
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

for (const responseMode of ["delayed", "lost"] as const) {
  test(`entity deletion stays successful when the response is ${responseMode}`, stories("US-E3-04"), async ({ page, request }) => {
    const owner = await register(request, "DeleteOwner");
    const token = await tokenFor(request, owner.email);
    const headers = { Authorization: `Bearer ${token}` };
    const worldName = `Delete World ${Date.now()}`;
    const worldResponse = await request.post(`${apiBase}/worlds`, {
      headers, data: { name: worldName, description: "Deletion recovery fixture", visibility: "private" },
    });
    expect(worldResponse.ok(), await worldResponse.text()).toBeTruthy();
    const worldId = (await worldResponse.json()).id;
    const typesResponse = await request.get(`${apiBase}/worlds/${worldId}/entity-types`, { headers });
    const typeId = (await typesResponse.json())[0].id;
    const entityResponse = await request.post(`${apiBase}/entities`, {
      headers, data: { world_id: worldId, entity_type_id: typeId, name: "Delete target" },
    });
    expect(entityResponse.ok(), await entityResponse.text()).toBeTruthy();
    const entityId = (await entityResponse.json()).id;

    // The real backend commits the deletion. Only delivery of its response is disrupted.
    await page.route(`${apiBase}/entities/${entityId}`, async route => {
      if (route.request().method() !== "DELETE") return route.continue();
      const response = await route.fetch();
      expect(response.status()).toBe(204);
      if (responseMode === "lost") return route.abort("failed");
      await new Promise(resolve => setTimeout(resolve, 15000));
      await route.fulfill({ response });
    });

    await login(page, owner.email);
    await page.getByRole("button", { name: "World Management", exact: true }).click();
    await page.locator(".worlds-card").filter({ hasText: worldName }).click();
    await page.getByRole("button", { name: "Open World", exact: true }).click();
    await page.getByRole("button", { name: "Entities", exact: true }).click();
    await page.locator(".entity-table-row").filter({ hasText: "Delete target" }).click();
    await page.getByRole("button", { name: "Remove", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete entity", exact: true }).click();
    await expect(page.getByRole("status")).toContainText('Deleted entity "Delete target".', { timeout: 25000 });
    await expect(page.locator(".toast.error")).toHaveCount(0);
    await expect(page.locator(".entity-table-row")).toHaveCount(0);
    expect((await request.get(`${apiBase}/entities/${entityId}`, { headers })).status()).toBe(404);
    await page.reload();
    await page.getByRole("button", { name: "World Management", exact: true }).click();
    await page.locator(".worlds-card").filter({ hasText: worldName }).click();
    await page.getByRole("button", { name: "Open World", exact: true }).click();
    await page.getByRole("button", { name: "Entities", exact: true }).click();
    await expect(page.locator(".entity-table-row")).toHaveCount(0);
  });
}

test("invitation grants access only after acceptance; decline grants none", stories("US-E6-04", "US-E2-03"), async ({ browser, request }) => {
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
  // Retry only ECONNRESET on idempotent reads; HTTP authorization failures are never retried.
  const beforeAcceptance = await request.get(`${apiBase}/worlds/${worldId}`, {
    headers: { Authorization: `Bearer ${collaboratorToken}` }, maxRetries: 1,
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
      headers: { Authorization: `Bearer ${collaboratorToken}` }, maxRetries: 1,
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
      headers: { Authorization: `Bearer ${declinedToken}` }, maxRetries: 1,
    });
    expect(access.ok()).toBeFalsy();
  } finally {
    await declinedContext.close();
  }
});

test("viewer requests Editor access and owner approves", stories("US-E6-01", "US-E6-02"), async ({ browser, request }) => {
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

test("a relationship created in the browser is persisted in the real graph", stories("US-E4-01", "US-E4-04", "US-E5-01", "US-E5-02", "US-E5-03"), async ({ page, request }, testInfo) => {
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

test("an owner creates a discussion and posts a reply", stories("US-E9-02", "US-E9-03"), async ({ page, request }) => {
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

test("an owner reviews and merges another user's pending proposal", stories("US-E7-05"), async ({ page, request }) => {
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

// Live-provider acceptance is collected only by an explicitly enabled run.
if (process.env.E2E_AI_ENABLED === "1" && process.env.E2E_AI_MODE === "live") {
  test("a generated draft is reviewed before adoption", async ({ page, request }) => {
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
    await page.getByRole("button", { name: "Update Entity", exact: true }).click();
    await expect.poll(async () => {
      const response = await request.get(`${apiBase}/entities/${entityId}`, { headers });
      return (await response.json()).summary;
    }).toBe(reviewedSummary);
  });
}

test("guest discovery exposes public worlds and requests registration before a protected action", stories("US-E2-04"), async ({ page, request }) => {
  const owner = await register(request, "GuestWorldOwner");
  const headers = { Authorization: `Bearer ${await tokenFor(request, owner.email)}` };
  const prefix = `Guest discovery ${Date.now()}`;
  const publicResponse = await request.post(`${apiBase}/worlds`, {
    headers, data: { name: `${prefix} public`, description: "Public discovery fixture", visibility: "public_collaborate" },
  });
  expect(publicResponse.ok(), await publicResponse.text()).toBeTruthy();
  const publicWorld = await publicResponse.json();
  const privateResponse = await request.post(`${apiBase}/worlds`, {
    headers, data: { name: `${prefix} private`, description: "Private discovery fixture", visibility: "private" },
  });
  expect(privateResponse.ok(), await privateResponse.text()).toBeTruthy();
  const privateWorld = await privateResponse.json();
  const protectedWrites: string[] = [];
  page.on("request", req => {
    if (req.url().startsWith(apiBase) && ["POST", "PUT", "PATCH", "DELETE"].includes(req.method())) {
      protectedWrites.push(req.url());
    }
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Explore Worlds" }).click();
  await page.getByPlaceholder("Search worlds...").fill(prefix);
  await expect(page.locator(".worlds-card")).toHaveCount(1);
  await page.locator(".worlds-card").filter({ hasText: publicWorld.name }).click();
  await expect(page.locator(".worlds-detail-panel")).toContainText("Guest viewer");
  await page.getByRole("button", { name: "Request edit access", exact: true }).click();
  const prompt = page.getByRole("dialog", { name: "Register an account to continue" });
  await expect(prompt).toBeVisible();
  expect(protectedWrites).toEqual([]);
  await prompt.getByRole("button", { name: "Keep exploring" }).click();
  await page.getByRole("button", { name: "Open World", exact: true }).click();
  await expect(page.getByRole("heading", { name: publicWorld.name, exact: true })).toBeVisible();
  expect((await request.get(`${apiBase}/worlds/${publicWorld.id}`)).status()).toBe(200);
  expect((await request.get(`${apiBase}/worlds/${privateWorld.id}`)).ok()).toBe(false);
  expect(protectedWrites).toEqual([]);
});

test("profile cropping cancels without uploading and saves real canvas pixels across reload", stories("US-E1-03"), async ({ page, request }) => {
  const owner = await register(request, "CropOwner");
  const headers = { Authorization: `Bearer ${await tokenFor(request, owner.email)}` };
  await login(page, owner.email);
  await page.getByRole("button", { name: "Open user profile" }).click();
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 200;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "red";
    ctx.fillRect(0, 0, 200, 200);
    ctx.fillStyle = "blue";
    ctx.fillRect(200, 0, 200, 200);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  const upload = { name: "crop-test.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") };
  const uploads: string[] = [];
  page.on("request", req => {
    if (req.url().includes("/auth/me/avatar") && req.method() === "PUT") uploads.push(req.url());
  });
  const beforeResponse = await request.get(`${apiBase}/auth/me`, { headers });
  expect(beforeResponse.ok()).toBeTruthy();
  const before = await beforeResponse.json();
  await page.getByTestId("avatar-input").setInputFiles(upload);
  const crop = page.getByRole("dialog", { name: "Crop profile photo" });
  await expect(crop).toBeVisible();
  await crop.getByRole("button", { name: "Cancel", exact: true }).click();
  expect((await (await request.get(`${apiBase}/auth/me`, { headers })).json()).avatar_updated_at).toBe(before.avatar_updated_at);
  expect(uploads).toEqual([]);

  await page.getByTestId("avatar-input").setInputFiles(upload);
  await expect(crop.getByRole("button", { name: "Save photo", exact: true })).toBeEnabled();
  const corner = crop.getByRole("button", { name: "Resize bottom right crop corner" });
  for (let i = 0; i < 5; i++) await corner.press("Shift+ArrowUp");
  const frame = crop.getByRole("group", { name: "Crop frame" });
  for (let i = 0; i < 4; i++) await frame.press("Shift+ArrowRight");
  await crop.getByRole("button", { name: "Save photo", exact: true }).click();
  await expect(crop).toBeHidden();
  expect(uploads).toHaveLength(1);
  await expect(page.getByRole("status")).toContainText("Photo updated.");
  await page.reload();
  await page.getByRole("button", { name: "Open user profile" }).click();
  const avatar = page.locator(".profile-avatar img");
  await expect(avatar).toBeVisible();
  // The chosen source square is 120px; cropping caps at 256px without upscaling.
  await expect.poll(() => avatar.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([120, 120]);
  const center = await avatar.evaluate((img: HTMLImageElement) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, 256, 256);
    return [...ctx.getImageData(128, 128, 1, 1).data];
  });
  expect(center[2]).toBeGreaterThan(200);
  expect(center[0]).toBeLessThan(50);
});
