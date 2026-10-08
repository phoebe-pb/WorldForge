import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ImageAssistantPanel } from "../../src/ai-assistant/ImageAssistantPanel";
import { WorldAssistantPanel } from "../../src/ai-assistant/WorldAssistantPanel";
import * as imageApi from "../../src/ai-assistant/imageApi";
import * as textApi from "../../src/ai-assistant/api";
import type { ImageDraft } from "../../src/ai-assistant/imageApi";
import type { World, Entity } from "../../src/types";

vi.mock("../../src/ai-assistant/imageApi", () => ({ imageRequest: vi.fn(), imageBlob: vi.fn() }));
vi.mock("../../src/ai-assistant/api", async (original) => ({
  ...await original<typeof textApi>(), assistantRequest: vi.fn(), streamDraft: vi.fn(),
}));

const world: World = { id: "w1", name: "Elyria", description: "No magic", visibility: "private", role: "owner", updated_at: "2026-10-08" };
const entity: Entity = { id: "e1", world_id: "w1", name: "Guardian", entity_type_id: "t1", summary: "Silver hair",
  body: "Blind left eye", attributes: {}, current_version: 1, created_by_name: "Alice", created_at: "", updated_at: "" };
const prepared: ImageDraft = { id: "d1", world_id: "w1", entity_id: "e1", target_kind: "entity_image", target_name: "Guardian",
  prompt: "Portrait at dusk", style: "painterly", aspect_ratio: "1:1", status: "prepared", created_at: "2026-10-08",
  brief: { scene: "A guardian at dusk", established_facts: [{ source_key: "entity:e1", quote: "Silver hair" }], creative_choices: ["Warm lighting"], conflicts: [] },
  sources: [{ key: "entity:e1", name: "Guardian", origin: "selected", record: { name: "Guardian", summary: "Silver hair", body: "Blind left eye" } }],
  image_url: null, error_message: null, adoption: null };
const generated: ImageDraft = { ...prepared, status: "draft", image_url: "/assistant/images/drafts/d1/content" };

function setup(drafts: ImageDraft[] = [], entities: Entity[] = [entity]) {
  const calls: { path: string; body?: unknown }[] = [];
  vi.mocked(imageApi.imageRequest).mockImplementation((async (path: string, _token: string, body?: unknown) => {
    calls.push({ path, body });
    if (path.endsWith("/workspace")) return { entities };
    if (path.includes("/drafts?")) return drafts;
    if (path.endsWith("/brief")) return prepared;
    if (path.endsWith("/generate")) return generated;
    if (path.endsWith("/discard")) return undefined;
    if (path.endsWith("/save")) return { ...generated, saved_at: "2026-10-08" };
    if (path.endsWith("/submit")) return { ...generated, status: "submitted", proposal_status: "pending" };
    if (path.endsWith("/adopt")) return { draft: { ...generated, status: "saved" }, world: null };
    throw new Error(`Unexpected path: ${path}`);
  }) as typeof imageApi.imageRequest);
  return calls;
}

async function loaded() {
  await waitFor(() => expect(screen.getByRole("button", { name: "New image draft" })).toBeEnabled());
}

beforeEach(() => {
  vi.resetAllMocks();
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:image") });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
  vi.mocked(imageApi.imageBlob).mockResolvedValue(new Blob(["image"], { type: "image/png" }));
});

describe("Image illustration", () => {
  it("requires an existing entity and generates an image from one click", async () => {
    const user = userEvent.setup(); const calls = setup();
    render(<ImageAssistantPanel token="t" world={world} />); await loaded();
    await user.click(screen.getByRole("button", { name: "Existing entity" }));
    await user.type(screen.getByLabelText("Describe the image"), "Portrait at dusk");
    expect(screen.getByRole("button", { name: "Generate image" })).toBeDisabled();
    await user.selectOptions(screen.getByLabelText("Entity to illustrate"), "e1");
    await user.click(screen.getByRole("button", { name: "Generate image" }));
    expect(await screen.findByRole("img", { name: "Generated illustration for Guardian" })).toBeInTheDocument();
    expect(calls.find(call => call.path.endsWith("/brief"))?.body).toEqual({
      world_id: "w1", target_kind: "entity_image", entity_id: "e1", reference_ids: [], prompt: "Portrait at dusk", style: "painterly", aspect_ratio: "1:1",
    });
    expect(calls.filter(call => call.path.endsWith("/generate"))).toHaveLength(1);
    expect(calls.some(call => call.path.endsWith("/adopt"))).toBe(false);
    expect(screen.getByText("Image details and settings").parentElement).not.toHaveAttribute("open");
    expect(screen.getByRole("heading", { name: "Scene description" })).not.toBeVisible();
  });

  it("does not start duplicate requests while preparing image context", async () => {
    const user = userEvent.setup(); setup();
    const handler = vi.mocked(imageApi.imageRequest).getMockImplementation()!;
    let resolve: (draft: ImageDraft) => void = () => {};
    const waiting = new Promise<ImageDraft>(done => { resolve = done; });
    let preparations = 0;
    vi.mocked(imageApi.imageRequest).mockImplementation((async (path, token, body, signal) => {
      if (path.endsWith("/brief")) { preparations++; return waiting; }
      return handler(path, token, body, signal);
    }) as typeof imageApi.imageRequest);
    render(<ImageAssistantPanel token="t" world={world} />); await loaded();
    await user.type(screen.getByLabelText("Describe the image"), "Portrait at dusk");
    await user.dblClick(screen.getByRole("button", { name: "Generate image" }));
    expect(preparations).toBe(1);
    expect(screen.getByRole("button", { name: "Generate image" })).toBeDisabled();
    resolve(prepared);
    expect(await screen.findByRole("img", { name: "Generated illustration for Guardian" })).toBeInTheDocument();
  });

  it("keeps a wide ratio for world covers", async () => {
    const user = userEvent.setup(); const calls = setup();
    render(<ImageAssistantPanel token="t" world={world} />); await loaded();
    expect(screen.getByLabelText("Aspect ratio")).toBeDisabled();
    expect(screen.getByLabelText("Aspect ratio")).toHaveValue("16:9");
    await user.type(screen.getByLabelText("Describe the image"), "City panorama");
    await user.click(screen.getByRole("button", { name: "Generate image" }));
    await screen.findByRole("img", { name: "Generated illustration for Guardian" });
    expect(calls.find(call => call.path.endsWith("/brief"))?.body).toEqual(expect.objectContaining({ entity_id: null, target_kind: "world_cover", aspect_ratio: "16:9" }));
  });

  it("blocks conflicting briefs and invalidates the selected brief when the request changes", async () => {
    const user = userEvent.setup(); setup([{ ...prepared, brief: { ...prepared.brief, conflicts: ["No magic is established"] } }]);
    render(<ImageAssistantPanel token="t" world={world} />); await loaded();
    await user.click(screen.getByRole("button", { name: /Guardian/ }));
    expect(screen.getByRole("alert")).toHaveTextContent("No magic is established");
    expect(screen.queryByRole("button", { name: "Retry image" })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Describe the image"), " without magic");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Generate image" })).toBeEnabled();
  });

  it.each(["owner", "co_owner"] as const)("generates a preview and removes the draft after %s creates the entity image", async role => {
    const user = userEvent.setup(); const calls = setup([prepared]); const onSaved = vi.fn();
    render(<ImageAssistantPanel token="t" world={{ ...world, role }} onSaved={onSaved} />); await loaded();
    await user.click(screen.getByRole("button", { name: /Guardian/ }));
    await user.click(screen.getByRole("button", { name: "Retry image" }));
    expect(await screen.findByRole("img", { name: "Generated illustration for Guardian" })).toBeInTheDocument();
    expect(calls.some(call => call.path.endsWith("/adopt"))).toBe(false);
    await user.click(screen.getByRole("button", { name: "Create entity image" }));
    expect(await screen.findByText("Entity image updated and saved to resources.")).toBeInTheDocument();
    expect(calls.find(call => call.path.endsWith("/adopt"))?.body).toEqual({ destination: "entity_image" });
    expect(onSaved).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: /Guardian/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Generated illustration for Guardian" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Describe the image")).toHaveValue("");
  });

  it("saves an image draft without applying it and removes profile and crop guidance", async () => {
    const user = userEvent.setup(); const calls = setup([generated]);
    render(<ImageAssistantPanel token="t" world={world} />); await loaded();
    await user.click(screen.getByRole("button", { name: /Guardian/ }));
    expect(screen.queryByRole("button", { name: "Set as profile image" })).not.toBeInTheDocument();
    expect(screen.queryByText("Images are cropped to the selected ratio. Keep the main subject centered.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Discard draft" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    expect(await screen.findByText("Image draft saved.")).toBeInTheDocument();
    expect(calls.filter(call => call.path.endsWith("/save"))).toHaveLength(1);
    expect(calls.some(call => call.path.endsWith("/adopt"))).toBe(false);
    expect(screen.getByRole("button", { name: "Create entity image" })).toBeEnabled();
  });

  it("shows sources and labels unspecified details as creative choices", async () => {
    const user = userEvent.setup(); setup([prepared]);
    render(<ImageAssistantPanel token="t" world={world} />); await loaded();
    await user.click(screen.getByRole("button", { name: /Guardian/ }));
    await user.click(screen.getByText("Image details and settings"));
    expect(screen.getByText("Creative choices")).toBeInTheDocument();
    expect(screen.getByText("Warm lighting")).toBeInTheDocument();
    await user.click(screen.getByText("Settings used for this image (1)"));
    expect(screen.getByText("Guardian · Selected entity")).toBeInTheDocument();
    expect(screen.getByText("Blind left eye")).toBeInTheDocument();
  });

  it("rechecks an old missing-appearance warning and generates successfully", async () => {
    const user = userEvent.setup(); const calls = setup([{ ...prepared,
      brief: { ...prepared.brief, conflicts: ["No specific physical description is saved"] } }]);
    render(<ImageAssistantPanel token="t" world={world} />); await loaded();
    await user.click(screen.getByRole("button", { name: /Guardian/ }));
    await user.click(screen.getByRole("button", { name: "Recheck and generate" }));
    expect(await screen.findByRole("img", { name: "Generated illustration for Guardian" })).toBeInTheDocument();
    expect(calls.filter(call => call.path.endsWith("/brief"))).toHaveLength(1);
    expect(calls.filter(call => call.path.endsWith("/generate"))).toHaveLength(1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("does not start image generation for an actual settings conflict", async () => {
    const user = userEvent.setup(); const calls = setup();
    const handler = vi.mocked(imageApi.imageRequest).getMockImplementation()!;
    vi.mocked(imageApi.imageRequest).mockImplementation((async (path, token, body, signal) => {
      if (path.endsWith("/brief")) return { ...prepared, brief: { ...prepared.brief, conflicts: ["Red hair contradicts saved silver hair"] } };
      return handler(path, token, body, signal);
    }) as typeof imageApi.imageRequest);
    render(<ImageAssistantPanel token="t" world={world} />); await loaded();
    await user.type(screen.getByLabelText("Describe the image"), "Make their hair red");
    await user.click(screen.getByRole("button", { name: "Generate image" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Red hair contradicts saved silver hair");
    expect(calls.some(call => call.path.endsWith("/generate"))).toBe(false);
  });

  it("retains the prepared image after failure and retries without preparing it twice", async () => {
    const user = userEvent.setup(); const calls = setup();
    const handler = vi.mocked(imageApi.imageRequest).getMockImplementation()!;
    let attempts = 0;
    vi.mocked(imageApi.imageRequest).mockImplementation((async (path, token, body, signal) => {
      if (path.endsWith("/generate") && attempts++ === 0) throw new Error("Cloudflare quota reached");
      if (path.includes("/drafts?") && attempts) return [{ ...prepared, error_message: "Cloudflare quota reached" }];
      return handler(path, token, body, signal);
    }) as typeof imageApi.imageRequest);
    render(<ImageAssistantPanel token="t" world={world} />); await loaded();
    await user.type(screen.getByLabelText("Describe the image"), "Portrait at dusk");
    await user.click(screen.getByRole("button", { name: "Generate image" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Retry image" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Retry image" }));
    expect(await screen.findByRole("img", { name: "Generated illustration for Guardian" })).toBeInTheDocument();
    expect(calls.filter(call => call.path.endsWith("/brief"))).toHaveLength(1);
  });

  it("lets editors save and submit image proposals without direct creation", async () => {
    const user = userEvent.setup(); const calls = setup([generated]); const onOpenRequests = vi.fn();
    render(<ImageAssistantPanel token="t" world={{ ...world, role: "editor" }} onOpenRequests={onOpenRequests} />); await loaded();
    await user.click(screen.getByRole("button", { name: /Guardian/ }));
    expect(screen.getByRole("button", { name: "Download image" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Create entity image" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Set as profile image" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save draft" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Discard draft" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Submit proposal" }));
    expect(await screen.findByText("Image proposal submitted for owner or co-owner review.")).toBeInTheDocument();
    expect(calls.filter(call => call.path.endsWith("/submit"))).toHaveLength(1);
    expect(calls.some(call => call.path.endsWith("/adopt"))).toBe(false);
    expect(screen.queryByRole("button", { name: "Discard draft" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "View proposal" }));
    expect(onOpenRequests).toHaveBeenCalledOnce();
  });

  it("offers cover creation to co-owners", async () => {
    const user = userEvent.setup(); setup([{ ...generated, target_kind: "world_cover", entity_id: null }]);
    render(<ImageAssistantPanel token="t" world={{ ...world, role: "co_owner" }} />); await loaded();
    await user.click(screen.getByRole("button", { name: /Guardian/ }));
    expect(screen.getByRole("button", { name: "Create world image" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Save draft" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Discard draft" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Submit proposal" })).not.toBeInTheDocument();
  });

  it.each(["owner", "co_owner"] as const)("refreshes world metadata and removes the draft after %s applies a cover", async role => {
    const user = userEvent.setup(); setup([{ ...generated, target_kind: "world_cover", entity_id: null }]);
    const handler = vi.mocked(imageApi.imageRequest).getMockImplementation()!;
    vi.mocked(imageApi.imageRequest).mockImplementation((async (path, token, body, signal) => {
      if (path.endsWith("/adopt")) return { draft: { ...generated, target_kind: "world_cover", status: "saved" }, world: { ...world, cover_image_updated_at: "new-cover" } };
      return handler(path, token, body, signal);
    }) as typeof imageApi.imageRequest);
    const onWorldUpdated = vi.fn();
    render(<ImageAssistantPanel token="t" world={{ ...world, role }} onWorldUpdated={onWorldUpdated} />); await loaded();
    await user.click(screen.getByRole("button", { name: /Guardian/ }));
    await user.click(screen.getByRole("button", { name: "Create world image" }));
    await waitFor(() => expect(onWorldUpdated).toHaveBeenCalledWith(expect.objectContaining({ cover_image_updated_at: "new-cover" })));
    expect(screen.queryByRole("button", { name: /Guardian/ })).not.toBeInTheDocument();
    expect(screen.getByText("No image drafts yet.")).toBeInTheDocument();
  });

  it("removes an approved editor draft when returning to the active panel", async () => {
    const user = userEvent.setup();
    const submitted: ImageDraft = { ...generated, status: "submitted", proposal_status: "pending" };
    setup([submitted]);
    const handler = vi.mocked(imageApi.imageRequest).getMockImplementation()!;
    let approved = false;
    vi.mocked(imageApi.imageRequest).mockImplementation((async (path, token, body, signal) => {
      if (approved && path.includes("/drafts?")) return [];
      return handler(path, token, body, signal);
    }) as typeof imageApi.imageRequest);
    render(<ImageAssistantPanel token="t" world={{ ...world, role: "editor" }} onOpenRequests={vi.fn()} />); await loaded();
    await user.click(screen.getByRole("button", { name: /Guardian/ }));
    expect(screen.getByRole("button", { name: "View proposal" })).toBeInTheDocument();
    approved = true;
    fireEvent.focus(window);
    expect(await screen.findByText("No image drafts yet.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "View proposal" })).not.toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Generated illustration for Guardian" })).not.toBeInTheDocument();
  });

  it("handles an empty world without offering new entity creation in image mode", async () => {
    const user = userEvent.setup(); setup([], []);
    render(<ImageAssistantPanel token="t" world={world} />); await loaded();
    await user.click(screen.getByRole("button", { name: "Existing entity" }));
    expect(screen.getByText("Save an entity in Entity Summary before creating its image.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Name")).not.toBeInTheDocument();
  });

  it("preserves text and image form inputs when switching modes", async () => {
    const user = userEvent.setup(); setup();
    vi.mocked(textApi.assistantRequest).mockImplementation((async (path: string) => path.endsWith("/workspace") ?
      { entities: [entity], entity_types: [{ id: "t1", name: "Character" }] } : []) as typeof textApi.assistantRequest);
    render(<WorldAssistantPanel token="t" world={world} />);
    await waitFor(() => expect(screen.getByLabelText("Name")).toBeEnabled());
    await user.type(screen.getByLabelText("Name"), "New character");
    await user.type(screen.getByLabelText("What would you like to create or improve?"), "Keep this summary request");
    await user.click(screen.getByRole("button", { name: "Image Illustration" })); await loaded();
    await user.type(screen.getByLabelText("Describe the image"), "Keep this image request");
    await user.click(screen.getByRole("button", { name: "Entity Summary" }));
    expect(screen.getByLabelText("Name")).toHaveValue("New character");
    expect(screen.getByLabelText("What would you like to create or improve?")).toHaveValue("Keep this summary request");
    await user.click(screen.getByRole("button", { name: "Image Illustration" })); await loaded();
    expect(screen.getByLabelText("Describe the image")).toHaveValue("Keep this image request");
  });
});
