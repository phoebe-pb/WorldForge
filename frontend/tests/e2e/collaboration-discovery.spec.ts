import { expect, test } from "@playwright/test";
import { account, apiBase, fixture, jsonGet, login, openWorld, stories } from "./support";

test.setTimeout(90_000);

test("owner invites through the UI, changes a member role and removes access", stories("US-E6-03", "US-E6-05"), async ({ page, request, browser }) => {
  const f = await fixture(request, "AccessUI");
  const member = await account(request, "InvitedEditor");
  await login(page, f.owner.email);
  await openWorld(page, f.world.name);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Manage access", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "Invite editors", exact: true }).fill(member.email);
  await dialog.getByRole("option").filter({ hasText: member.email }).click();
  await dialog.getByRole("button", { name: "Save access", exact: true }).click();
  await expect(dialog).toBeHidden();
  const access = await jsonGet(request, `/worlds/${f.world.id}/access`, f.headers);
  expect(access.pending_invitations.some((i: { email: string }) => i.email === member.email)).toBeTruthy();
  expect((await request.get(`${apiBase}/worlds/${f.world.id}`, { headers: member.headers })).ok()).toBeFalsy();
  const memberContext = await browser.newContext();
  try {
    const memberPage = await memberContext.newPage();
    await login(memberPage, member.email);
    await memberPage.locator(".worldforge-nav").getByRole("button", { name: /Notification/i }).click();
    await memberPage.getByRole("button", { name: "Invitations" }).click();
    await memberPage.locator(".invitation-card").filter({ hasText: f.world.name }).getByRole("button", { name: "Accept", exact: true }).click();
    await expect(memberPage.locator(".invitation-card").filter({ hasText: f.world.name }).getByText("Accepted", { exact: true })).toBeVisible();
    expect((await jsonGet(request, `/worlds/${f.world.id}`, member.headers)).role).toBe("editor");
    await page.getByRole("button", { name: "Manage access", exact: true }).click();
    await dialog.getByRole("button", { name: `Manage access for ${member.email}`, exact: true }).click();
    await dialog.getByRole("menuitem", { name: "Downgrade to viewer", exact: true }).click();
    await dialog.getByRole("button", { name: "Save access", exact: true }).click();
    await expect(dialog).toBeHidden();
    expect((await jsonGet(request, `/worlds/${f.world.id}`, member.headers)).role).toBe("viewer");
    await page.getByRole("button", { name: "Manage access", exact: true }).click();
    await dialog.getByRole("button", { name: `Manage access for ${member.email}`, exact: true }).click();
    await dialog.getByRole("menuitem", { name: "Remove access", exact: true }).click();
    await dialog.getByRole("button", { name: "Save access", exact: true }).click();
    await expect(dialog).toBeHidden();
    expect((await request.get(`${apiBase}/worlds/${f.world.id}`, { headers: member.headers })).ok()).toBeFalsy();
    expect((await jsonGet(request, `/entities?world_id=${f.world.id}`, f.headers)).length).toBe(2);
  } finally { await memberContext.close(); }
});

test("forum search and visibility filters return only matching accessible discussions", stories("US-E9-01"), async ({ page, request }) => {
  const f = await fixture(request, "ForumSearch");
  for (const visibility of ["public", "private"]) {
    const response = await request.post(`${apiBase}/forums/threads`, { headers: f.headers, data: {
      world_id: f.world.id, title: `${visibility} northern archive`, content: `Opening ${visibility} discussion`, visibility,
    } });
    expect(response.ok(), await response.text()).toBeTruthy();
  }
  await login(page, f.owner.email);
  await openWorld(page, f.world.name);
  await page.getByRole("button", { name: "Forum", exact: true }).click();
  const list = page.locator(".forum-thread-list");
  await expect(list.getByRole("button")).toHaveCount(2);
  await page.getByRole("button", { name: "Filter discussions", exact: true }).click();
  await page.getByRole("menuitem", { name: "Private", exact: true }).click();
  await expect(list.getByRole("button")).toHaveCount(1);
  await expect(list).toContainText("private northern archive");
  await page.getByRole("button", { name: "Filter discussions", exact: true }).click();
  await page.getByRole("menuitem", { name: "Public", exact: true }).click();
  await expect(list.getByRole("button")).toHaveCount(1);
  await expect(list).toContainText("public northern archive");
  await page.getByRole("searchbox", { name: "Search discussions", exact: true }).fill("no-such-discussion");
  await expect(list.getByRole("button")).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Search discussions", exact: true }).fill("northern");
  await expect(list.getByRole("button")).toHaveCount(1);
  await list.getByRole("button").click();
  await expect(page.getByRole("heading", { name: "public northern archive", exact: true })).toBeVisible();
});

test("dashboard guide navigates and notification sorting/read state persist", stories("US-E10-01", "US-E10-02"), async ({ page, request }) => {
  const f = await fixture(request, "DashboardUI");
  const inviter = await account(request, "Notifier");
  const response = await request.post(`${apiBase}/worlds`, { headers: inviter.headers, data: {
    name: `Notification ${Date.now()}`, description: "Invitation for read-state verification", visibility: "private_group", editor_emails: [f.owner.email],
  } });
  expect(response.ok()).toBeTruthy();
  const invitedWorld = await response.json();
  await login(page, f.owner.email);
  await expect(page.getByRole("heading", { name: "Statistics Overview", exact: true })).toBeVisible();
  await expect(page.locator(".dashboard-stat").filter({ hasText: "Owned Worlds" })).toContainText("1");
  await page.getByRole("button", { name: /Learn WorldForge/ }).click();
  const guide = page.getByRole("dialog");
  await expect(guide).toBeVisible();
  await guide.getByRole("button", { name: "Next", exact: true }).click();
  await guide.getByRole("button", { name: "Back", exact: true }).click();
  await guide.getByRole("button", { name: /Close|Skip/ }).first().click();
  await expect(guide).toBeHidden();
  await page.getByRole("button", { name: /View all notifications/ }).click();
  await page.getByRole("button", { name: "Invitations" }).click();
  await page.getByRole("combobox").selectOption("oldest");
  const invitation = page.locator(".invitation-card").filter({ hasText: invitedWorld.name });
  await expect(invitation).toBeVisible();
  await invitation.getByRole("button", { name: "Mark Read", exact: true }).click();
  await expect(invitation.getByRole("button", { name: "Mark Read", exact: true })).toHaveCount(0);
  await page.reload();
  await page.locator(".worldforge-nav").getByRole("button", { name: /Notification/i }).click();
  await page.getByRole("button", { name: "Invitations" }).click();
  await expect(invitation).toBeVisible();
  await expect(invitation.getByRole("button", { name: "Mark Read", exact: true })).toHaveCount(0);
  for (const channel of ["Access Requests", "Pull Requests"]) {
    await page.getByRole("button", { name: channel, exact: true }).click();
    await page.getByRole("button", { name: "All Requests", exact: true }).click();
    await page.getByRole("combobox").selectOption("newest");
    await expect(page.locator(".requests-empty")).toBeVisible();
  }
});
