import { useEffect, useRef, useState } from "react";
import { Entity, EntityType, World } from "../types";
import { RelationshipLabelField } from "../components/RelationshipLabelField";
import { assistantRequest, streamDraft, draftStatusLabel, Draft, Source } from "./api";
import "./assistant.css";

function References({ sources }: { sources: Source[] }) {
  const labels = {
    world: "World setting",
    selected: "Selected",
    selected_relationship: "Selected relationship",
    retrieved: "Automatically retrieved",
  } as const;
  return <details><summary>Settings used for this draft ({sources.length})</summary>
    <p>These are the supplied facts and excerpts, not a guarantee that every suggestion is consistent.</p>
    {sources.map(source => <details key={source.key}><summary className="ai-source-heading"><span>{source.name}</span><span className={`ai-source-badge ${source.origin}`}>{labels[source.origin]}</span></summary>
      <dl>{Object.entries(source.record).map(([field, value]) => <div key={field}>
        <dt>{field.replace(/_/g, " ")}</dt>
        <dd>{Array.isArray(value) ? value.map(item => typeof item === "string" ? item : JSON.stringify(item)).join("\n\n") : typeof value === "object" ? JSON.stringify(value, null, 2) : String(value ?? "")}</dd>
      </div>)}</dl>
    </details>)}
  </details>;
}

export function AssistantPanel({ token, world, readOnly = false, existingRelationshipLabels = [], onSaved, onOpenRequests }: {
  token: string; world: World; readOnly?: boolean; existingRelationshipLabels?: string[]; onSaved?: () => void; onOpenRequests?: () => void;
}) {
  const [entities, setEntities] = useState<Entity[]>([]);
  const [types, setTypes] = useState<EntityType[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [target, setTarget] = useState("");
  const [task, setTask] = useState<"create" | "update">("create");
  const [references, setReferences] = useState<string[]>([]);
  const [referenceSearch, setReferenceSearch] = useState("");
  const [prompt, setPrompt] = useState("");
  const [requestedWords, setRequestedWords] = useState("");
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState("");
  const [relatedEntityId, setRelatedEntityId] = useState("");
  const [relationshipLabel, setRelationshipLabel] = useState("");
  const [relationshipDirection, setRelationshipDirection] = useState<"outgoing" | "incoming">("outgoing");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [generating, setGenerating] = useState(false);
  const [preview, setPreview] = useState("");
  const [generationStatus, setGenerationStatus] = useState("");
  const [generationSources, setGenerationSources] = useState<Source[]>([]);
  const mounted = useRef(true);
  const abort = useRef<AbortController | null>(null);
  const promptInput = useRef<HTMLTextAreaElement | null>(null);
  const editable = !readOnly && ["owner", "co_owner", "editor"].includes(world.role ?? "viewer");
  const api = <T,>(path: string, body?: unknown, signal?: AbortSignal) => assistantRequest<T>(path, token, body, signal);
  const entity = entities.find(item => item.id === (draft?.entity_id ?? target));
  const currentSummaryWords = entity?.summary.trim() ? entity.summary.trim().split(/\s+/).length : 0;
  const relationshipEntities = entities.filter(item => item.id !== draft?.entity_id);
  const hasPendingReview = drafts.some(row => ["pending", "conflict", "resolved"].includes(row.status));

  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    if (editable) {
      setBusy(true);
      Promise.all([
        assistantRequest<{ entities: Entity[]; entity_types: EntityType[] }>(`/worlds/${world.id}/workspace`, token, undefined, controller.signal),
        assistantRequest<Draft[]>(`/assistant/drafts?world_id=${encodeURIComponent(world.id)}`, token, undefined, controller.signal),
      ]).then(([workspace, rows]) => {
        if (controller.signal.aborted) return;
        setEntities(workspace.entities); setTypes(workspace.entity_types); setType(workspace.entity_types[0]?.id ?? ""); setDrafts(rows);
      }).catch(error => { if (!controller.signal.aborted) setMessage(String(error.message)); })
        .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    }
    return () => { mounted.current = false; controller.abort(); abort.current?.abort(); };
  }, [world.id, token, editable]);

  useEffect(() => {
    if (!editable || busy) return;
    const controller = new AbortController();
    let refreshing = false;
    const refreshReviews = async () => {
      if (refreshing || document.visibilityState === "hidden") return;
      refreshing = true;
      try {
        const rows = await assistantRequest<Draft[]>(`/assistant/drafts?world_id=${encodeURIComponent(world.id)}`, token, undefined, controller.signal);
        if (!controller.signal.aborted) {
          setDrafts(rows);
          setDraft(current => current ? rows.find(row => row.id === current.id) ?? null : null);
        }
      } catch { /* Keep the current view on a transient background refresh error. */ }
      finally { refreshing = false; }
    };
    const onReturn = () => { void refreshReviews(); };
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    const timer = hasPendingReview ? window.setInterval(onReturn, 15000) : undefined;
    return () => {
      controller.abort();
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
      window.clearInterval(timer);
    };
  }, [editable, busy, hasPendingReview, world.id, token]);

  function resetDraftForm() {
    setDraft(null);
    setTask("create");
    setTarget("");
    setType(types[0]?.id ?? "");
    setName("");
    setPrompt("");
    setRequestedWords("");
    setText("");
    setRelatedEntityId("");
    setRelationshipLabel("");
    setRelationshipDirection("outgoing");
    setReferences([]);
    setReferenceSearch("");
    setPreview("");
    setGenerationStatus("");
    setGenerationSources([]);
    setMessage("");
    // Starting a new form does not discard or modify any stored draft.
    promptInput.current?.focus();
  }

  function newDraft() {
    if (!busy) resetDraftForm();
  }

  function openDraft(value: Draft) {
    const selected = entities.find(item => item.id === value.entity_id);
    setDraft(value); setText(value.text); setPrompt(value.prompt); setTarget(value.entity_id ?? "");
    setTask(value.entity_id ? "update" : "create");
    setName(value.name ?? selected?.name ?? ""); setType(value.entity_type_id ?? selected?.entity_type_id ?? types[0]?.id ?? "");
    setRelatedEntityId(""); setRelationshipLabel(""); setRelationshipDirection("outgoing");
    setMessage("");
    setPreview(""); setGenerationStatus(""); setGenerationSources([]);
  }

  async function run(work: (signal: AbortSignal) => Promise<void>) {
    if (busy) return;
    setBusy(true); setMessage("");
    const controller = new AbortController(); abort.current = controller;
    try { await work(controller.signal); }
    catch (error) { if (mounted.current) setMessage(error instanceof Error ? error.message : "Request failed"); }
    finally { if (mounted.current) setBusy(false); }
  }

  async function generate(signal: AbortSignal) {
    setDraft(null); setPreview(""); setGenerationSources([]);
    setGenerationStatus("Preparing world settings..."); setGenerating(true);
    try {
      const value = await streamDraft(token, {
        world_id: world.id, entity_id: task === "update" ? target : null,
        name: task === "create" ? name : undefined,
        entity_type_id: task === "create" ? type : entities.find(item => item.id === target)?.entity_type_id,
        reference_ids: references, prompt,
        requested_words: requestedWords ? Number(requestedWords) : null,
      }, signal, event => {
        if (!mounted.current || signal.aborted) return;
        if (event.type === "status") setGenerationStatus(event.message);
        if (event.type === "sources") setGenerationSources(event.sources);
        if (event.type === "delta") setPreview(current => current + event.text);
      });
      if (!mounted.current) return;
      openDraft(value); setDrafts(rows => [value, ...rows]);
    } catch (error) {
      if (mounted.current) setGenerationStatus("Generation incomplete — preview only");
      throw error;
    } finally {
      if (mounted.current) setGenerating(false);
    }
  }

  async function adopt(signal: AbortSignal) {
    if (!draft) return;
    const relationship = relatedEntityId ? {
      related_entity_id: relatedEntityId,
      label: relationshipLabel,
      direction: relationshipDirection,
    } : undefined;
    const value = await api<Draft>(`/assistant/drafts/${draft.id}/adopt`, {
      name, entity_type_id: type, summary: text, relationship,
    }, signal);
    if (!mounted.current) return;
    if (value.adoption?.kind === "proposal") {
      setDraft(value);
      setDrafts(rows => rows.map(row => row.id === value.id ? value : row));
      setMessage("Submitted to the existing Pull Requests queue. The world is unchanged until approval.");
    } else {
      setDrafts(rows => rows.filter(row => row.id !== value.id));
      resetDraftForm();
      setMessage("Saved to the world with a version record.");
    }
    onSaved?.();
    const workspace = await api<{ entities: Entity[] }>(`/worlds/${world.id}/workspace`, undefined, signal);
    if (mounted.current) setEntities(workspace.entities);
  }

  async function saveDraft(signal: AbortSignal) {
    if (!draft) return;
    const value = await api<Draft>(`/assistant/drafts/${draft.id}/save`, {
      name, entity_type_id: type, summary: text,
    }, signal);
    if (!mounted.current) return;
    setDraft(value);
    setDrafts(rows => rows.map(row => row.id === value.id ? value : row));
    setMessage("Draft saved.");
  }

  async function discardDraft(signal: AbortSignal) {
    if (!draft || draft.status !== "draft") return;
    const id = draft.id;
    await api<void>(`/assistant/drafts/${id}/discard`, {}, signal);
    if (!mounted.current) return;
    setDrafts(rows => rows.filter(row => row.id !== id));
    resetDraftForm();
    setMessage("Draft deleted.");
  }

  if (!editable) return <section className="ai-panel"><h2>AI Assistant</h2><p>{readOnly && world.role !== "viewer" ? "Switch to Owner or Editor mode to use the assistant." : "Generation is available to owners, co-owners and editors."}</p></section>;
  return <section className="ai-panel" aria-busy={busy}>
    <div className="ai-layout"><aside>
      <h2>Your drafts</h2>
      <button type="button" disabled={busy} onClick={newDraft}>New draft</button>
      {!drafts.length && <p>No drafts yet.</p>}
      {drafts.map(row => <button className={`ai-draft ${draft?.id === row.id ? "ai-selected" : ""}`} key={row.id} disabled={busy} onClick={() => openDraft(row)}><strong>{row.prompt.slice(0, 80)}</strong><small>{draftStatusLabel(row.status)}</small></button>)}
    </aside><main>
      <h2>Create with your world in mind</h2>
      <p>Relevant information from {world.name} is included automatically. Review every draft before using it.</p>
      {message && <p className="ai-message" role="status">{message}</p>}
      <form onSubmit={event => { event.preventDefault(); void run(generate); }}>
        <fieldset disabled={busy}><legend>What would you like to work on?</legend>
          <div className="ai-task-options">
            <button type="button" aria-pressed={task === "create"} onClick={() => { setTask("create"); setTarget(""); setName(""); setDraft(null); setRelatedEntityId(""); setRequestedWords(""); }}>Create a new entity</button>
            <button type="button" aria-pressed={task === "update"} onClick={() => { setTask("update"); setName(""); setDraft(null); setRelatedEntityId(""); setRequestedWords(""); }}>Improve an existing entity</button>
          </div>
          {task === "update" ? <label>Entity to improve<select required value={target} onChange={event => { setTarget(event.target.value); setName(entities.find(item => item.id === event.target.value)?.name ?? ""); setDraft(null); setRelatedEntityId(""); }}><option value="">Select an entity</option>{entities.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
            : <><label>Name<input required maxLength={255} value={name} disabled={!!draft} onChange={event => setName(event.target.value)} /></label>
              <label>Entity type<select required value={type} onChange={event => { setType(event.target.value); setDraft(null); }}><option value="">Select a type</option>{types.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label></>}
          <details><summary>Add reference entities (optional, {references.length}/5)</summary>
            <p>These are references, not entities that will be modified.</p>
            <label>Find a reference<input type="search" value={referenceSearch} onChange={event => setReferenceSearch(event.target.value)} /></label>
            <div className="ai-reference-list">{entities.filter(item => item.name.toLowerCase().includes(referenceSearch.toLowerCase())).map(item => <label key={item.id}><input type="checkbox" checked={references.includes(item.id)} disabled={!references.includes(item.id) && references.length >= 5} onChange={event => setReferences(current => event.target.checked ? [...current, item.id] : current.filter(id => id !== item.id))} />{item.name}</label>)}</div>
            <p>Selected: {references.map(id => entities.find(item => item.id === id)?.name).filter(Boolean).join(", ") || "None — automatic retrieval is still enabled."}</p>
          </details>
          {entity && <details><summary>Current summary</summary><p>{entity.summary || "Empty"}</p></details>}
          {task === "create" ? <label className="ai-word-count-field">
            <span className="ai-word-count-line">Desired summary <input aria-label="Desired summary" type="number" min="1" step="1" value={requestedWords} onChange={event => setRequestedWords(event.target.value)} /> words (optional)</span>
            <small>Leave blank to generate approximately 100–150 words.</small>
          </label> : <label className="ai-word-count-field">
            <span className="ai-word-count-line">Current summary [{currentSummaryWords}] words, Additional words to generate <input aria-label="Additional words to generate" type="number" min="1" step="1" value={requestedWords} onChange={event => setRequestedWords(event.target.value)} /> words (optional)</span>
            <small>Leave blank to add approximately 100–150 words.</small>
          </label>}
          <label>What would you like to create or improve?<textarea ref={promptInput} required maxLength={4000} value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="Expand this character's background while preserving their faction and role." /></label>
          <button className="ai-primary" disabled={!prompt.trim() || (task === "update" ? !target : !type || !name.trim())}>{busy ? "Working…" : draft ? "Generate another draft" : "Generate draft"}</button>
        </fieldset>
      </form>
      {!draft && generationStatus && <section className="ai-preview">
        <h2>Draft preview</h2>
        <p role="status">{generationStatus}</p>
        {generating && <button type="button" onClick={() => abort.current?.abort()}>Stop generation</button>}
        {!!generationSources.length && <References sources={generationSources} />}
        <div className="ai-stream-text" aria-label="Generated draft preview">{preview || "Your draft will appear here as it is generated."}</div>
        <p>Editing and saving become available after generation completes.</p>
      </section>}
      {draft && <section>
        <h2>{draft.status === "draft" ? "Edit draft" : "Draft details"}</h2><p>{draft.entity_id ? `Update ${entity?.name ?? "selected entity"}` : "Create a new entity"} · {draftStatusLabel(draft.status)}</p>
        {["pending", "conflict", "resolved"].includes(draft.status) && <p>Submitted for owner review in Pull Requests. The world will change only after approval.</p>}
        <References sources={draft.sources} />
        {draft.status === "draft" ? <form onSubmit={event => { event.preventDefault(); void run(adopt); }}><fieldset disabled={busy}><legend>Final entity content</legend>
          <label>Entity type<select required disabled={!!draft.entity_id || !!draft.entity_type_id} value={type} onChange={event => setType(event.target.value)}>{types.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label>Proposed summary<textarea className="ai-output" required maxLength={20000} value={text} onChange={event => setText(event.target.value)} /></label>
          {!draft.entity_id && <details className="ai-relationship-section"><summary>Add relationship (optional)</summary>
            {relationshipEntities.length ? <>
              <label>Related entity<select value={relatedEntityId} onChange={event => { setRelatedEntityId(event.target.value); if (!event.target.value) setRelationshipLabel(""); }}><option value="">No relationship</option>{relationshipEntities.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
              <RelationshipLabelField
                key={draft.id}
                value={relationshipLabel}
                onChange={setRelationshipLabel}
                existingLabels={existingRelationshipLabels}
                disabled={!relatedEntityId}
              />
              <label>Direction<select value={relationshipDirection} onChange={event => setRelationshipDirection(event.target.value as "outgoing" | "incoming")} disabled={!relatedEntityId}>
                <option value="outgoing">Draft entity → Related entity</option>
                <option value="incoming">Related entity → Draft entity</option>
              </select></label>
            </> : <p>No other entities are available to relate.</p>}
          </details>}
          <button type="button" onClick={() => void run(saveDraft)}>Save draft</button>
          <button className="ai-primary">{world.role === "editor" ? "Submit request" : draft.entity_id ? "Update Entity" : "Create Entity"}</button>
          <button type="button" onClick={() => void run(discardDraft)}>Discard draft</button>
        </fieldset></form> : <><p>{draft.text}</p>{draft.adoption?.proposal_id && <button type="button" onClick={onOpenRequests}>View in Pull Requests</button>}</>}
      </section>}
    </main></div>
  </section>;
}
