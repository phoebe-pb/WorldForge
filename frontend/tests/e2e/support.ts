import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const apiBase = `${process.env.E2E_BACKEND_URL ?? "http://127.0.0.1:18000"}/api`;
export const password = "DemoPassword123";
export const stories = (...ids: string[]) => ({ annotation: ids.map(description => ({ type: "user_story", description })) });

export async function account(request: APIRequestContext, label = "StoryUser") {
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const user = { email: `story-${unique}@example.com`, displayName: `${label}-${unique}` };
  const created = await request.post(`${apiBase}/auth/register`, { data: {
    email: user.email, display_name: user.displayName, password,
  } });
  expect(created.ok(), await created.text()).toBeTruthy();
  const logged = await request.post(`${apiBase}/auth/login`, { data: { email: user.email, password } });
  expect(logged.ok(), await logged.text()).toBeTruthy();
  return { ...user, headers: { Authorization: `Bearer ${(await logged.json()).access_token}` } };
}

export async function login(page: Page, email: string, pass = password) {
  await page.goto("/");
  await page.getByRole("textbox", { name: "Email address" }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(pass);
  await page.locator("#auth-form").getByRole("button", { name: "Login", exact: true }).click();
  await expect(page.getByRole("button", { name: "Logout", exact: true })).toBeVisible();
  await expect(page.locator(".dashboard-stat").first()).toBeVisible();
}

export async function openWorld(page: Page, name: string) {
  await page.getByRole("button", { name: "World Management", exact: true }).click();
  await page.getByPlaceholder("Search worlds...").fill(name);
  await page.locator(".worlds-card").filter({ hasText: name }).click();
  await page.getByRole("button", { name: "Open World", exact: true }).click();
}

export async function fixture(request: APIRequestContext, label = "Story", visibility = "private_group") {
  const owner = await account(request, label);
  const worldResponse = await request.post(`${apiBase}/worlds`, { headers: owner.headers, data: {
    name: `${label} ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    description: "Northern archive with rivers and travellers.", visibility,
  } });
  expect(worldResponse.ok(), await worldResponse.text()).toBeTruthy();
  const world = await worldResponse.json();
  const typesResponse = await request.get(`${apiBase}/worlds/${world.id}/entity-types`, { headers: owner.headers });
  expect(typesResponse.ok()).toBeTruthy();
  const types = await typesResponse.json() as { id: string; name: string }[];
  const character = types.find(t => t.name === "Character")!;
  const entities = [];
  for (const name of ["Aria", "Bram"]) {
    const response = await request.post(`${apiBase}/entities`, { headers: owner.headers, data: {
      world_id: world.id, entity_type_id: character.id, name, summary: `${name} guards the northern river.`,
    } });
    expect(response.ok(), await response.text()).toBeTruthy();
    entities.push(await response.json());
  }
  return { owner, world, types, entities, headers: owner.headers };
}

export async function jsonGet(request: APIRequestContext, path: string, headers: Record<string, string>) {
  const response = await request.get(`${apiBase}${path}`, { headers });
  expect(response.ok(), await response.text()).toBeTruthy();
  return response.json();
}
