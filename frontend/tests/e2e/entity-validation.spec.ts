import { expect, test } from "@playwright/test";
import { apiBase, fixture, jsonGet, login, openWorld, stories } from "./support";

test("create a predefined Character in the UI and verify details after reload", stories("US-E3-01", "US-E3-03"), async ({ page, request }) => {
  const f = await fixture(request, "PredefinedEntity");
  await login(page, f.owner.email);
  await openWorld(page, f.world.name);
  await page.getByRole("button", { name: "Entities", exact: true }).click();
  await page.getByRole("button", { name: "New Entity", exact: true }).click();
  const form = page.locator(".entity-editor-form");
  await form.getByRole("combobox", { name: "Entity Type", exact: true }).selectOption({ label: "Character" });
  await form.getByLabel("Name", { exact: false }).fill("Flint");
  await form.getByRole("textbox", { name: "Summary", exact: true }).fill("A keeper of the northern gate.");
  await form.getByRole("button", { name: "Create Entity", exact: true }).click();
  const row = page.locator(".entity-table-row").filter({ hasText: "Flint" });
  await expect(row).toContainText("Character");
  const entities = await jsonGet(request, `/entities?world_id=${f.world.id}`, f.headers);
  const entity = entities.find((e: { name: string }) => e.name === "Flint");
  expect(entity.summary).toBe("A keeper of the northern gate.");
  const graph = await jsonGet(request, `/worlds/${f.world.id}/graph`, f.headers);
  expect(graph.nodes.some((n: { id: string }) => n.id === entity.id)).toBeTruthy();
  await page.reload();
  await openWorld(page, f.world.name);
  await page.getByRole("button", { name: "Entities", exact: true }).click();
  await row.click();
  await expect(page.locator(".entity-detail-panel")).toContainText("A keeper of the northern gate.");
});

test("world creation rejects a missing Description before any world is saved", stories("US-E2-01"), async ({ page, request }) => {
  const f = await fixture(request, "RequiredDescription");
  await login(page, f.owner.email);
  await page.getByRole("button", { name: "Create New World", exact: true }).first().click();
  const modal = page.locator(".create-world-modal");
  await modal.getByLabel("World Name", { exact: true }).fill("Unsaved missing description");
  await modal.getByRole("button", { name: "Create World", exact: true }).click();
  await expect(modal).toBeVisible();
  const worlds = await jsonGet(request, "/worlds", f.headers);
  expect(worlds.worlds.some((w: { name: string }) => w.name === "Unsaved missing description")).toBeFalsy();
  await modal.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(modal).toBeHidden();
});
