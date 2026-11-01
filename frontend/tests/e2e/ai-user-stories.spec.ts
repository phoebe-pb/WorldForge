import { expect, test } from "@playwright/test";
import { account, apiBase, fixture, jsonGet, login, openWorld, stories } from "./support";

test.describe("AI workflows with deterministic external adapters", () => {
  test.skip(process.env.E2E_AI_MODE === "live", "Requires the deterministic E2E launcher");
  test.setTimeout(90_000);

  test("AI summary references and requested length survive review, save and adoption", stories("US-E8-01", "US-E8-02", "US-E8-04"), async ({ page, request }) => {
    const f = await fixture(request, "AIText");
    await login(page, f.owner.email);
    await openWorld(page, f.world.name);
    await page.getByRole("button", { name: "AI Assistant", exact: true }).click();
    const panel = page.locator(".ai-panel");
    await panel.getByLabel("Name", { exact: true }).fill("Nora");
    await panel.getByRole("combobox", { name: "Entity type", exact: true }).selectOption({ label: "Character" });
    await panel.locator("summary").filter({ hasText: "Add reference entities" }).click();
    await panel.getByRole("checkbox", { name: "Aria", exact: true }).check();
    await panel.getByLabel("Desired summary", { exact: true }).fill("40");
    await panel.getByLabel("What would you like to create or improve?").fill("Describe Aria's traveller. Write 200 words.");
    await panel.getByRole("button", { name: "Generate draft", exact: true }).click();
    await expect(panel.getByRole("heading", { name: "Edit draft", exact: true })).toBeVisible();
    const drafts = await jsonGet(request, `/assistant/drafts?world_id=${f.world.id}`, f.headers);
    expect(drafts).toHaveLength(1);
    expect(drafts[0].text.trim().split(/\s+/)).toHaveLength(40);
    expect(drafts[0].sources.some((s: { name: string; origin: string }) => s.name === "Aria" && s.origin === "selected")).toBeTruthy();
    expect((await jsonGet(request, `/entities?world_id=${f.world.id}`, f.headers)).some((e: { name: string }) => e.name === "Nora")).toBeFalsy();
    await panel.getByLabel("Proposed summary").fill("Nora carries the reviewed northern map.");
    await panel.getByRole("button", { name: "Save draft", exact: true }).click();
    await expect(panel.getByRole("status")).toContainText(/saved/i);
    await page.reload();
    await openWorld(page, f.world.name);
    await page.getByRole("button", { name: "AI Assistant", exact: true }).click();
    await panel.locator(".ai-draft").first().click();
    await expect(panel.getByLabel("Proposed summary")).toHaveValue("Nora carries the reviewed northern map.");
    await panel.getByRole("button", { name: "Create Entity", exact: true }).click();
    await expect.poll(async () => (await jsonGet(request, `/entities?world_id=${f.world.id}`, f.headers)).find((e: { name: string }) => e.name === "Nora")?.summary).toBe("Nora carries the reviewed northern map.");
  });

  test("AI improvement and regeneration preserve earlier drafts; discard leaves entity unchanged", stories("US-E8-01", "US-E8-02", "US-E8-04"), async ({ page, request }) => {
    const f = await fixture(request, "AIRegenerate");
    await login(page, f.owner.email);
    await openWorld(page, f.world.name);
    await page.getByRole("button", { name: "AI Assistant", exact: true }).click();
    const panel = page.locator(".ai-panel");
    await panel.getByRole("button", { name: "Improve an existing entity", exact: true }).click();
    await panel.getByLabel("Entity to improve").selectOption(f.entities[0].id);
    await panel.getByLabel("Additional words to generate").fill("20");
    await panel.getByLabel("What would you like to create or improve?").fill("Add the northern background.");
    await panel.getByRole("button", { name: "Generate draft", exact: true }).click();
    await expect(panel.getByRole("heading", { name: "Edit draft", exact: true })).toBeVisible();
    const first = await jsonGet(request, `/assistant/drafts?world_id=${f.world.id}`, f.headers);
    expect(first).toHaveLength(1);
    expect(first[0].text.trim().split(/\s+/)).toHaveLength(f.entities[0].summary.split(/\s+/).length + 20);
    await panel.getByLabel("What would you like to create or improve?").fill("Revise the northern background.");
    await panel.getByRole("button", { name: "Generate another draft", exact: true }).click();
    await expect(panel.locator(".ai-draft")).toHaveCount(2);
    await expect(panel.getByRole("heading", { name: "Edit draft", exact: true })).toBeVisible();
    await panel.getByRole("button", { name: "Discard draft", exact: true }).click();
    await expect(panel.locator(".ai-draft")).toHaveCount(1);
    expect((await jsonGet(request, `/entities/${f.entities[0].id}`, f.headers)).summary).toBe(f.entities[0].summary);
  });

  test("AI invalid length, stop and provider failure retain no draft", stories("US-E8-01", "US-E8-02", "US-E8-04"), async ({ page, request }) => {
    const f = await fixture(request, "AIStop");
    await login(page, f.owner.email);
    await openWorld(page, f.world.name);
    await page.getByRole("button", { name: "AI Assistant", exact: true }).click();
    const panel = page.locator(".ai-panel");
    await panel.getByLabel("Name", { exact: true }).fill("Transient draft");
    await panel.getByRole("combobox", { name: "Entity type", exact: true }).selectOption({ label: "Character" });
    await panel.getByLabel("What would you like to create or improve?").fill("[E2E_SLOW] Generate traveller.");
    await panel.getByLabel("Desired summary", { exact: true }).fill("0");
    await panel.getByRole("button", { name: "Generate draft", exact: true }).click();
    expect(await panel.getByLabel("Desired summary", { exact: true }).evaluate((i: HTMLInputElement) => i.validity.valid)).toBeFalsy();
    expect(await jsonGet(request, `/assistant/drafts?world_id=${f.world.id}`, f.headers)).toHaveLength(0);
    await panel.getByLabel("Desired summary", { exact: true }).fill("");
    await panel.getByRole("button", { name: "Generate draft", exact: true }).click();
    await panel.getByRole("button", { name: "Stop generation", exact: true }).click();
    await expect(panel.getByRole("button", { name: "Generate draft", exact: true })).toBeEnabled();
    await expect(panel.getByLabel("Proposed summary")).toHaveCount(0);
    await panel.getByLabel("What would you like to create or improve?").fill("[E2E_FAIL] Generate traveller.");
    await panel.getByRole("button", { name: "Generate draft", exact: true }).click();
    await expect(panel.getByRole("status").first()).toContainText(/failure/i);
    expect(await jsonGet(request, `/assistant/drafts?world_id=${f.world.id}`, f.headers)).toHaveLength(0);
  });

  for (const target of ["world_cover", "entity_image"] as const) {
    test(`AI ${target} has correct default ratio and is applied only after review`, stories("US-E8-03", "US-E8-04"), async ({ page, request }) => {
      const f = await fixture(request, "AIImage");
      await login(page, f.owner.email);
      await openWorld(page, f.world.name);
      await page.getByRole("button", { name: "AI Assistant", exact: true }).click();
      await page.getByRole("button", { name: "Image Illustration", exact: true }).click();
      const panel = page.locator(".ai-panel");
      if (target === "entity_image") {
        await panel.getByRole("button", { name: "Existing entity", exact: true }).click();
        await panel.getByLabel("Entity to illustrate").selectOption(f.entities[0].id);
      }
      await expect(panel.getByRole("combobox", { name: "Aspect ratio", exact: true })).toHaveValue(target === "world_cover" ? "16:9" : "1:1");
      await panel.getByLabel("Describe the image").fill("Illustrate the northern archive.");
      await panel.getByRole("button", { name: "Generate image", exact: true }).click();
      await expect(panel.getByRole("img", { name: /Generated illustration for/ })).toBeVisible();
      if (target === "world_cover") expect((await jsonGet(request, `/worlds/${f.world.id}`, f.headers)).cover_image_updated_at).toBeFalsy();
      else expect(await jsonGet(request, `/entities/${f.entities[0].id}/resources`, f.headers)).toHaveLength(0);
      await panel.getByRole("button", { name: target === "world_cover" ? "Save as World Cover" : "Save to Entity Resource", exact: true }).click();
      if (target === "world_cover") await expect.poll(async () => !!(await jsonGet(request, `/worlds/${f.world.id}`, f.headers)).cover_image_updated_at).toBeTruthy();
      else await expect.poll(async () => (await jsonGet(request, `/entities/${f.entities[0].id}/resources`, f.headers)).length).toBe(1);
      expect((await jsonGet(request, `/entities/${f.entities[0].id}`, f.headers)).summary).toBe(f.entities[0].summary);
    });
  }

  test("Editor AI adoption remains a proposal until owner approval", stories("US-E8-04", "US-E7-05"), async ({ page, request }) => {
    const f = await fixture(request, "AIEditor");
    const editor = await account(request, "AIEditor");
    const invited = await request.put(`${apiBase}/worlds/${f.world.id}/access`, { headers: f.headers, data: {
      visibility: "private_group", editor_emails: [editor.email], co_owner_emails: [], viewer_emails: [],
    } });
    expect(invited.ok(), await invited.text()).toBeTruthy();
    const access = await jsonGet(request, `/worlds/${f.world.id}/access`, f.headers);
    const invite = access.pending_invitations.find((i: { email: string }) => i.email === editor.email);
    expect(invite).toBeTruthy();
    const accepted = await request.post(`${apiBase}/notifications/invitations/${invite.id}/respond`, { headers: editor.headers, data: { decision: "accepted" } });
    expect(accepted.ok(), await accepted.text()).toBeTruthy();
    await login(page, editor.email);
    await openWorld(page, f.world.name);
    await page.getByRole("button", { name: "AI Assistant", exact: true }).click();
    const panel = page.locator(".ai-panel");
    await panel.getByRole("button", { name: "Improve an existing entity", exact: true }).click();
    await panel.getByLabel("Entity to improve").selectOption(f.entities[0].id);
    await panel.getByLabel("What would you like to create or improve?").fill("Add an Editor-reviewed account.");
    await panel.getByRole("button", { name: "Generate draft", exact: true }).click();
    await expect(panel.getByRole("heading", { name: "Edit draft", exact: true })).toBeVisible();
    await panel.getByLabel("Proposed summary").fill("The owner reviewed this Editor AI draft.");
    await panel.getByRole("button", { name: "Submit request", exact: true }).click();
    await expect(panel.getByText(/Submitted for owner review/)).toBeVisible();
    expect((await jsonGet(request, `/entities/${f.entities[0].id}`, f.headers)).summary).toBe(f.entities[0].summary);
    await page.getByRole("button", { name: "Logout", exact: true }).click();
    await login(page, f.owner.email);
    await openWorld(page, f.world.name);
    await page.getByRole("button", { name: "Pull Request", exact: true }).click();
    await page.locator(".request-table-row").filter({ hasText: "Aria" }).click();
    await page.locator(".request-detail-panel").getByRole("button", { name: "Approve", exact: true }).click();
    await expect.poll(async () => (await jsonGet(request, `/entities/${f.entities[0].id}`, f.headers)).summary).toBe("The owner reviewed this Editor AI draft.");
  });

});
