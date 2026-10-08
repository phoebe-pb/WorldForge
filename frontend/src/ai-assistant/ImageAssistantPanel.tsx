import { useEffect, useRef, useState } from "react";
import type { Entity, World } from "../types";
import { imageBlob, imageRequest, ImageAdoption, ImageDraft, ImageRatio, ImageStyle, ImageTarget } from "./imageApi";
import "./assistant.css";
import "./imageAssistant.css";

const labels: Record<ImageDraft["status"], string> = {
  prepared: "Not generated", generating: "Generating image", draft: "Image ready", saved: "Applied", submitted: "Proposal submitted",
};

export function ImagePreview({ draft, token, thumbnail = false }: {
  draft: Pick<ImageDraft, "id" | "image_url" | "aspect_ratio" | "target_name">; token: string; thumbnail?: boolean;
}) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(!thumbnail || typeof IntersectionObserver === "undefined");
  const container = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (visible || !container.current) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect(); }
    });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, [visible]);
  useEffect(() => {
    setUrl(""); setError("");
    if (!draft.image_url || !visible) return;
    const controller = new AbortController();
    let objectUrl = "";
    imageBlob(draft.image_url, token, controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      objectUrl = URL.createObjectURL(blob); setUrl(objectUrl);
    }).catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [draft.id, draft.image_url, token, visible]);
  return <div ref={container} className={thumbnail ? "ai-image-thumbnail" : "ai-image-preview"} style={thumbnail ? undefined : { aspectRatio: draft.aspect_ratio.replace(":", " / ") }}>
    {url ? <img src={url} alt={thumbnail ? "" : `Generated illustration for ${draft.target_name}`} /> : !thumbnail && <p role="status">{error || "Loading image preview..."}</p>}
  </div>;
}

export function ImageAssistantPanel({ token, world, active = true, onSaved, onWorldUpdated, onOpenRequests }: {
  token: string; world: World; active?: boolean; onSaved?: () => void; onWorldUpdated?: (world: World) => void; onOpenRequests?: () => void;
}) {
  const [entities, setEntities] = useState<Entity[]>([]);
  const [drafts, setDrafts] = useState<ImageDraft[]>([]);
  const [draft, setDraft] = useState<ImageDraft | null>(null);
  const [targetKind, setTargetKind] = useState<ImageTarget>("world_cover");
  const [target, setTarget] = useState("");
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState<ImageStyle>("painterly");
  const [ratio, setRatio] = useState<ImageRatio>("16:9");
  const [references, setReferences] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState("");
  const mounted = useRef(true);
  const operation = useRef<AbortController | null>(null);
  const editable = ["owner", "co_owner", "editor"].includes(world.role ?? "viewer");
  const generating = drafts.some(row => row.status === "generating");
  const pending = generating || drafts.some(row => row.status === "submitted" &&
    ["pending", "conflict", "resolved"].includes(row.proposal_status ?? "pending"));
  const blocked = busy || loading;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; operation.current?.abort(); };
  }, []);

  useEffect(() => {
    if (!active || !editable) return;
    const controller = new AbortController();
    setLoading(true);
    Promise.all([
      imageRequest<{ entities: Entity[] }>(`/worlds/${world.id}/workspace`, token, undefined, controller.signal),
      imageRequest<ImageDraft[]>(`/assistant/images/drafts?world_id=${encodeURIComponent(world.id)}`, token, undefined, controller.signal),
    ]).then(([workspace, rows]) => {
      if (controller.signal.aborted) return;
      setEntities(workspace.entities.filter(row => !row.is_deleted)); setDrafts(rows);
      setDraft(current => current ? rows.find(row => row.id === current.id) ?? null : null);
    }).catch(error => { if (!controller.signal.aborted) setMessage(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [active, editable, world.id, token]);

  useEffect(() => {
    if (!active || busy || !editable) return;
    const controller = new AbortController();
    let refreshing = false;
    const refresh = async () => {
      if (refreshing || document.visibilityState === "hidden") return;
      refreshing = true;
      try {
        const rows = await imageRequest<ImageDraft[]>(`/assistant/images/drafts?world_id=${encodeURIComponent(world.id)}`, token, undefined, controller.signal);
        if (!controller.signal.aborted) {
          setDrafts(rows); setDraft(current => current ? rows.find(row => row.id === current.id) ?? null : null);
        }
      } catch { /* Keep drafts visible during a transient refresh failure. */ }
      finally { refreshing = false; }
    };
    const onReturn = () => { void refresh(); };
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    const timer = pending ? window.setInterval(onReturn, generating ? 5000 : 15000) : undefined;
    return () => {
      controller.abort();
      if (timer !== undefined) window.clearInterval(timer);
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [active, busy, editable, generating, pending, world.id, token]);

  function store(value: ImageDraft) {
    setDraft(value); setDrafts(rows => [value, ...rows.filter(row => row.id !== value.id)]);
  }

  function open(value: ImageDraft) {
    setDraft(value); setTargetKind(value.target_kind); setTarget(value.entity_id ?? "");
    setPrompt(value.prompt); setStyle(value.style); setRatio(value.aspect_ratio);
    setReferences(value.sources.filter(row => row.origin === "selected" && row.key !== `entity:${value.entity_id}`)
      .map(row => row.key.replace("entity:", "")));
    setMessage(""); setProgress("");
  }

  function newDraft() {
    setDraft(null); setPrompt(""); setReferences([]); setSearch(""); setMessage(""); setProgress("");
  }

  async function run(status: string, work: (signal: AbortSignal) => Promise<void>) {
    if (blocked || operation.current) return;
    const controller = new AbortController(); operation.current = controller;
    setBusy(true); setMessage(""); setProgress(status);
    try { await work(controller.signal); }
    catch (error) { if (mounted.current) setMessage(error instanceof Error ? error.message : "Image request failed"); }
    finally {
      if (operation.current === controller) operation.current = null;
      if (mounted.current) { setBusy(false); setProgress(""); }
    }
  }

  async function createImage(signal: AbortSignal) {
    const value = await imageRequest<ImageDraft>("/assistant/images/brief", token, {
      world_id: world.id, target_kind: targetKind, entity_id: targetKind === "entity_image" ? target : null,
      reference_ids: references, prompt, style, aspect_ratio: targetKind === "world_cover" ? "16:9" : ratio,
    }, signal);
    if (!mounted.current || signal.aborted) return;
    store(value);
    if (value.brief.conflicts.length) {
      setMessage("The request conflicts with saved settings. Adjust the request and generate again.");
      return;
    }
    setProgress("Generating image...");
    await generate(signal, value);
  }

  async function generate(signal: AbortSignal, value = draft) {
    if (!value) return;
    store({ ...value, status: "generating", error_message: null });
    try {
      const generated = await imageRequest<ImageDraft>(`/assistant/images/drafts/${value.id}/generate`, token, {}, signal);
      if (mounted.current) { store(generated); setMessage("Image saved as a draft. Review it before applying it to the world."); }
    } catch (error) {
      // A timeout may leave server-side generation running; refresh instead of starting it twice.
      try {
        const rows = await imageRequest<ImageDraft[]>(`/assistant/images/drafts?world_id=${encodeURIComponent(world.id)}`, token, undefined, signal);
        if (mounted.current) { setDrafts(rows); setDraft(rows.find(row => row.id === value.id) ?? null); }
      } catch { /* Background polling will retry if generation is still running. */ }
      throw error;
    }
  }

  async function adopt(destination: "world_cover" | "entity_image", signal: AbortSignal) {
    if (!draft) return;
    const result = await imageRequest<ImageAdoption>(`/assistant/images/drafts/${draft.id}/adopt`, token, { destination }, signal);
    if (!mounted.current) return;
    setDrafts(rows => rows.filter(row => row.id !== result.draft.id));
    newDraft();
    // Cover metadata goes directly to the world state. A workspace refresh can carry
    // the previous cover timestamp, so use the content refresh only for entity images.
    if (result.world) onWorldUpdated?.({ ...world, ...result.world });
    else onSaved?.();
    setMessage(destination === "world_cover" ? "World cover updated." : "Entity image updated and saved to resources.");
  }

  async function saveDraft(signal: AbortSignal) {
    if (!draft) return;
    const saved = await imageRequest<ImageDraft>(`/assistant/images/drafts/${draft.id}/save`, token, {}, signal);
    if (mounted.current) { store(saved); setMessage("Image draft saved."); }
  }

  async function submitProposal(signal: AbortSignal) {
    if (!draft) return;
    const submitted = await imageRequest<ImageDraft>(`/assistant/images/drafts/${draft.id}/submit`, token, {}, signal);
    if (mounted.current) { store(submitted); setMessage("Image proposal submitted for owner or co-owner review."); }
  }

  async function discard(signal: AbortSignal) {
    if (!draft) return;
    await imageRequest<void>(`/assistant/images/drafts/${draft.id}/discard`, token, {}, signal);
    if (mounted.current) { setDrafts(rows => rows.filter(row => row.id !== draft.id)); newDraft(); setMessage("Image draft deleted."); }
  }

  async function download(signal: AbortSignal) {
    if (!draft?.image_url) return;
    const blob = await imageBlob(draft.image_url, token, signal);
    if (signal.aborted) return;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a"); anchor.href = url;
    anchor.download = `illustration-${draft.id}.${blob.type === "image/jpeg" ? "jpg" : blob.type === "image/webp" ? "webp" : "png"}`;
    anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (!editable) return <section className="ai-panel"><h2>Image Illustration</h2><p>Generation is available to owners, co-owners and editors.</p></section>;
  return <section className="ai-panel" aria-busy={blocked}>
    <div className="ai-layout"><aside>
      <h2>Your image drafts</h2>
      <button type="button" disabled={blocked} onClick={newDraft}>New image draft</button>
      {!drafts.length && <p>No image drafts yet.</p>}
      {drafts.map(row => <button type="button" key={row.id} disabled={blocked} className={`ai-draft ${draft?.id === row.id ? "ai-selected" : ""}`} onClick={() => open(row)}>
        {row.image_url && <ImagePreview draft={row} token={token} thumbnail />}
        <strong>{row.target_name}</strong><small>{row.target_kind === "world_cover" ? "World cover" : "Entity image"} · {labels[row.status]}</small>
        <small>{row.prompt.slice(0, 80)}</small>
      </button>)}
    </aside><main>
      <h2>Illustrate your world</h2>
      <p>Create a world cover or an image for an existing entity using the saved settings of {world.name}.</p>
      {message && <p className="ai-message" role="status">{message}</p>}
      {progress && <p role="status">{progress}</p>}
      <form onSubmit={event => { event.preventDefault(); void run("Preparing your image using saved world settings...", createImage); }}>
        <fieldset disabled={blocked}><legend>What would you like to illustrate?</legend>
          <div className="ai-task-options">
            <button type="button" aria-pressed={targetKind === "world_cover"} onClick={() => { setTargetKind("world_cover"); setRatio("16:9"); setDraft(null); }}>World cover</button>
            <button type="button" aria-pressed={targetKind === "entity_image"} onClick={() => { setTargetKind("entity_image"); setRatio("1:1"); setDraft(null); }}>Existing entity</button>
          </div>
          {targetKind === "entity_image" && <label>Entity to illustrate<select required value={target} onChange={event => { setTarget(event.target.value); setReferences(ids => ids.filter(id => id !== event.target.value)); setDraft(null); }}>
            <option value="">Select an existing entity</option>{entities.map(entity => <option key={entity.id} value={entity.id}>{entity.name}</option>)}
          </select></label>}
          {targetKind === "entity_image" && !entities.length && <p>Save an entity in Entity Summary before creating its image.</p>}
          <div className="ai-image-options">
            <label>Art style<select value={style} onChange={event => { setStyle(event.target.value as ImageStyle); setDraft(null); }}>
              <option value="painterly">Painterly illustration</option><option value="watercolor">Watercolor</option>
              <option value="cinematic">Cinematic concept art</option><option value="ink">Ink illustration</option><option value="realistic">Realistic</option>
            </select></label>
            <label>Aspect ratio<select value={targetKind === "world_cover" ? "16:9" : ratio} disabled={targetKind === "world_cover"} onChange={event => { setRatio(event.target.value as ImageRatio); setDraft(null); }}>
              <option value="1:1">1:1 · Square</option><option value="3:4">3:4 · Portrait</option>
              <option value="4:3">4:3 · Landscape</option><option value="16:9">16:9 · Wide cover</option>
            </select></label>
          </div>
          <details><summary>Reference entities (optional, {references.length}/5)</summary>
            <p>References provide background. They are not automatically included as subjects in the image.</p>
            <label>Find an image reference<input type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
            <div className="ai-reference-list">{entities.filter(entity => (targetKind !== "entity_image" || entity.id !== target) && entity.name.toLowerCase().includes(search.toLowerCase())).map(entity => <label key={entity.id}>
              <input type="checkbox" checked={references.includes(entity.id)} disabled={!references.includes(entity.id) && references.length >= 5} onChange={event => {
                setReferences(ids => event.target.checked ? [...ids, entity.id] : ids.filter(id => id !== entity.id)); setDraft(null);
              }} />{entity.name}
            </label>)}</div>
          </details>
          <label>Describe the image<textarea required maxLength={4000} value={prompt} onChange={event => { setPrompt(event.target.value); setDraft(null); }} placeholder={targetKind === "world_cover" ? "A panoramic view of the capital at dusk, with the mountains in the background." : "A portrait in their usual clothing, standing outside their home at dusk."} /></label>
          <button className="ai-primary" disabled={!prompt.trim() || (targetKind === "entity_image" && !target)}>Generate image</button>
        </fieldset>
      </form>
      {draft && <section className="ai-image-result">
        <h2>{draft.target_name} · {draft.adoption?.kept_current ? "Approved · Current state kept" : labels[draft.status]}</h2>
        {draft.error_message && <p role="alert">{draft.error_message}</p>}
        {!!draft.brief.conflicts.length && <div className="ai-message" role="alert"><strong>The request conflicts with saved settings</strong><ul>{draft.brief.conflicts.map((conflict, i) => <li key={i}>{conflict}</li>)}</ul><p>Adjust your request, or recheck it against the current settings.</p>
          <button type="button" disabled={blocked} onClick={() => void run("Rechecking your request against saved settings...", createImage)}>Recheck and generate</button>
        </div>}
        {draft.status === "prepared" && !draft.brief.conflicts.length && <button type="button" className="ai-primary" disabled={blocked} onClick={() => void run("Generating image...", signal => generate(signal))}>Retry image</button>}
        {draft.status === "generating" && <p role="status">Generating image. It will appear here when complete; you can return to this draft later.</p>}
        {draft.image_url && <><ImagePreview draft={draft} token={token} />
          <p>Check the image against the saved settings before using it. Unspecified details are artistic choices.</p>
          <button type="button" disabled={blocked} onClick={() => void run("Preparing download...", download)}>Download image</button>
        </>}
        <details className="ai-image-details"><summary>Image details and settings</summary>
        <div className="ai-visual-brief"><h3>Scene description</h3><p>{draft.brief.scene}</p>
          {!!draft.brief.established_facts.length && <><h4>Established facts</h4><ul>{draft.brief.established_facts.map((fact, i) => <li key={i}>{fact.quote} <small>({draft.sources.find(source => source.key === fact.source_key)?.name ?? "World setting"})</small></li>)}</ul></>}
          {!!draft.brief.creative_choices.length && <><h4>Creative choices</h4><ul>{draft.brief.creative_choices.map((choice, i) => <li key={i}>{choice}</li>)}</ul></>}
          <p>Unspecified visual details are creative choices. Applying an image does not change the entity's written settings.</p>
        </div>
        <details><summary>Settings used for this image ({draft.sources.length})</summary>
          {draft.sources.map(source => <details key={source.key}><summary>{source.name} · {source.origin === "world" ? "World setting" : source.origin === "selected" ? "Selected entity" : source.origin === "selected_relationship" ? "Direct relationship" : "Automatically retrieved"}</summary>
            <dl>{Object.entries(source.record).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{typeof value === "string" ? value : JSON.stringify(value, null, 2)}</dd></div>)}</dl>
          </details>)}
        </details>
        </details>
        {draft.status === "draft" && <>
          <button type="button" disabled={blocked} onClick={() => void run("Saving image draft...", saveDraft)}>Save draft</button>
          {world.role === "editor"
            ? <button type="button" className="ai-primary" disabled={blocked} onClick={() => void run("Submitting image proposal...", submitProposal)}>Submit proposal</button>
            : <button type="button" className="ai-primary" disabled={blocked} onClick={() => void run("Creating image...", signal => adopt(draft.target_kind === "world_cover" ? "world_cover" : "entity_image", signal))}>
              {draft.target_kind === "world_cover" ? "Create world image" : "Create entity image"}
            </button>}
        </>}
        {["prepared", "draft"].includes(draft.status) && <button type="button" disabled={blocked} onClick={() => void run("Deleting image draft...", discard)}>Discard draft</button>}
        {draft.status === "submitted" && <p>Proposal {draft.proposal_status ?? "pending"}. {onOpenRequests && <button type="button" onClick={onOpenRequests}>View proposal</button>}</p>}
      </section>}
    </main></div>
  </section>;
}
