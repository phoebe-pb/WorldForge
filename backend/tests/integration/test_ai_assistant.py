"""Isolated assistant integration tests. Providers are always stubbed."""
import pytest
import asyncio
import json
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.ai_assistant import providers, routes
from app.ai_assistant.retrieval import compact_retrieve, index
from app.ai_assistant.schemas import GenerateRequest
from app.db.session import SessionLocal
from app.main import create_app
from app.models import (AiGeneration, AiGenerationStatus, Entity, EntityChangeProposal,
                        EntityRelationship, EntityType, RelationshipChangeProposal,
                        User, WorldMember, WorldRole)

@pytest.fixture
def client():
    app = create_app()
    with TestClient(app) as client:
        yield client


def test_standard_app_registers_assistant_once(client):
    paths = [route.path for route in client.app.routes]
    assert paths.count("/api/assistant/generate") == 1
    assert "/api/auth/login" in paths
    assert "/api/proposals/entities" in paths


@pytest.fixture(autouse=True)
def fake_providers(monkeypatch):
    calls = {"embed": [], "generate": []}
    def embed(texts, query=False):
        calls["embed"].extend(texts)
        return [[1.0] + [0.0] * 767 for _ in texts]
    def generate(context, prompt):
        calls["generate"].append(context)
        return "A suggested winter festival without magic."
    async def stream_generate(context, prompt):
        calls["generate"].append(context)
        yield "A suggested winter "
        yield "festival without magic."
    monkeypatch.setattr(providers, "embed", embed)
    monkeypatch.setattr(providers, "generate", generate)
    monkeypatch.setattr(providers, "stream_generate", stream_generate)
    index.worlds.clear()
    return calls


def generate(user, world, entity_id=None, **extra):
    return user.client.post("/api/assistant/generate", headers=user.headers, json={
        "world_id": world["id"], "entity_id": entity_id, "name": "Festival",
        "prompt": "Write a winter festival", **extra})


def adopt(user, draft, entity_type, **extra):
    return user.client.post(f"/api/assistant/drafts/{draft['id']}/adopt", headers=user.headers, json={
        "entity_type_id": entity_type["id"], "name": draft.get("name", "Festival"),
        "summary": "User edited lore", **extra})


def member(world, user, role):
    with SessionLocal() as db:
        db.add(WorldMember(world_id=world["id"], user_id=user.id, role=role))
        db.commit()


def test_owner_create_and_retry_are_one_versioned_entity(alice, world_with_type):
    world, entity_type = world_with_type
    response = generate(alice, world)
    assert response.status_code == 200, response.text
    draft = response.json()
    assert draft["status"] == "draft"
    assert draft["name"] == "Festival"
    with SessionLocal() as db:
        assert db.query(Entity).count() == 0
    first = adopt(alice, draft, entity_type)
    assert first.status_code == 200, first.text
    assert first.json()["adoption"]["kind"] == "entity"
    assert first.json()["status"] == "saved"
    assert first.json()["reviewed_by_id"] is None
    assert first.json()["text"] == "User edited lore"
    assert adopt(alice, draft, entity_type).json()["adoption"] == first.json()["adoption"]
    assert adopt(alice, draft, entity_type, summary="Different").status_code == 409
    with SessionLocal() as db:
        assert db.query(Entity).count() == 1
        assert db.query(EntityRelationship).count() == 0
        assert db.query(Entity).first().summary == "User edited lore"
        assert db.get(AiGeneration, draft['id']).reviewed_by_id is None
    assert alice.client.get(
        f"/api/assistant/drafts?world_id={world['id']}", headers=alice.headers
    ).json() == []


def test_new_entity_name_is_required_before_generation_and_locked_afterward(alice, world_with_type):
    world, entity_type = world_with_type
    missing = alice.client.post("/api/assistant/generate", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"], "prompt": "Write lore"})
    assert missing.status_code == 422

    draft = generate(alice, world, entity_type_id=entity_type["id"], name="Winter Fair").json()
    assert draft["name"] == "Winter Fair"
    renamed = adopt(alice, draft, entity_type, name="Renamed Fair")
    assert renamed.status_code == 400
    assert "name selected for generation" in renamed.json()["detail"]
    with SessionLocal() as db:
        assert db.query(Entity).count() == 0


def test_owner_adds_only_the_selected_relationship(alice, world_with_type):
    world, entity_type = world_with_type
    related = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"], "name": "Silver Order"}).json()
    draft = generate(alice, world).json()

    response = adopt(alice, draft, entity_type, relationship={
        "related_entity_id": related["id"], "label": "member   of", "direction": "outgoing"})

    assert response.status_code == 200, response.text
    with SessionLocal() as db:
        created = db.query(Entity).filter(Entity.name == "Festival").one()
        relationship = db.query(EntityRelationship).one()
        assert relationship.source_entity_id == created.id
        assert relationship.target_entity_id == related["id"]
        assert relationship.label == "member of"


def test_improving_an_entity_rejects_a_new_relationship(alice, world_with_type):
    world, entity_type = world_with_type
    target = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"], "name": "Guard"}).json()
    related = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"], "name": "Captain"}).json()
    draft = generate(alice, world, target["id"]).json()

    response = adopt(alice, draft, entity_type, relationship={
        "related_entity_id": related["id"], "label": "commands", "direction": "incoming"})

    assert response.status_code == 400
    assert "only be added when creating" in response.json()["detail"]
    with SessionLocal() as db:
        assert db.query(EntityRelationship).count() == 0


def test_editor_relationship_waits_for_entity_proposal_approval(alice, bob, world_with_type):
    world, entity_type = world_with_type
    related = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"], "name": "Silver Order"}).json()
    member(world, bob, WorldRole.EDITOR)
    draft = generate(bob, world).json()

    submitted = adopt(bob, draft, entity_type, relationship={
        "related_entity_id": related["id"], "label": "member of", "direction": "outgoing"})

    assert submitted.status_code == 200, submitted.text
    proposal_id = submitted.json()["adoption"]["proposal_id"]
    with SessionLocal() as db:
        proposal = db.get(EntityChangeProposal, proposal_id)
        assert proposal.proposed_snapshot_json["relationship"]["related_entity_id"] == related["id"]
        assert db.query(EntityRelationship).count() == 0

    approved = alice.client.post(
        f"/api/proposals/entities/{proposal_id}/review",
        headers=alice.headers,
        json={"decision": "approved"},
    )

    assert approved.status_code == 200, approved.text
    with SessionLocal() as db:
        created = db.query(Entity).filter(Entity.name == "Festival").one()
        relationship = db.query(EntityRelationship).one()
        relationship_proposal = db.query(RelationshipChangeProposal).one()
        assert relationship.source_entity_id == created.id
        assert relationship.target_entity_id == related["id"]
        assert relationship_proposal.status.value == "approved"
        assert relationship_proposal.submitted_by_id == bob.id


def test_editor_uses_general_approval_and_live_status(alice, bob, world_with_type):
    world, entity_type = world_with_type
    member(world, bob, WorldRole.EDITOR)
    draft = generate(bob, world).json()
    response = adopt(bob, draft, entity_type)
    assert response.status_code == 200, response.text
    proposal_id = response.json()["adoption"]["proposal_id"]
    assert response.json()["status"] == "pending"
    assert response.json()["reviewed_by_id"] is None
    assert adopt(bob, draft, entity_type).json()["adoption"]["proposal_id"] == proposal_id
    with SessionLocal() as db:
        assert db.query(Entity).count() == 0
    response = alice.client.post(f"/api/proposals/entities/{proposal_id}/review", headers=alice.headers, json={"decision": "approved"})
    assert response.status_code == 200, response.text
    rows = bob.client.get(f"/api/assistant/drafts?world_id={world['id']}", headers=bob.headers).json()
    assert rows[0]["adoption"]["proposal_status"] == "approved"
    assert rows[0]["status"] == "approved"
    assert rows[0]["reviewed_by_id"] == alice.id


def test_ai_update_reuses_version_control_conflict_resolution(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"],
        "name": "Guard", "summary": "Original summary"}).json()
    member(world, bob, WorldRole.EDITOR)
    draft = generate(bob, world, entity["id"]).json()
    submitted = adopt(bob, draft, entity_type, summary="AI proposed summary").json()
    proposal_id = submitted["adoption"]["proposal_id"]

    changed = alice.client.patch(f"/api/entities/{entity['id']}", headers=alice.headers, json={
        "entity_type_id": entity_type["id"], "name": "Guard", "summary": "Newer owner summary"})
    assert changed.status_code == 200, changed.text

    conflicted = alice.client.post(
        f"/api/proposals/entities/{proposal_id}/review",
        headers=alice.headers,
        json={"decision": "approved"},
    ).json()
    assert conflicted["status"] == "conflict"
    assert conflicted["conflicting_fields"] == ["summary"]

    resolved_snapshot = {**conflicted["proposed_snapshot"], "summary": "Resolved AI summary"}
    resolved = alice.client.post(
        f"/api/proposals/entities/{proposal_id}/resolve",
        headers=alice.headers,
        json={"resolved_snapshot": resolved_snapshot},
    )
    assert resolved.status_code == 200, resolved.text
    assert resolved.json()["status"] == "resolved"

    approved = alice.client.post(
        f"/api/proposals/entities/{proposal_id}/review",
        headers=alice.headers,
        json={"decision": "approved"},
    )
    assert approved.status_code == 200, approved.text
    assert approved.json()["status"] == "approved"
    saved = alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).json()
    assert saved["summary"] == "Resolved AI summary"
    assert saved["current_version"] == 3
    rows = bob.client.get(f"/api/assistant/drafts?world_id={world['id']}", headers=bob.headers).json()
    assert rows[0]["status"] == "approved"


def test_foreign_reference_viewer_and_draft_ownership(alice, bob, world_with_type, fake_providers):
    world, entity_type = world_with_type
    assert generate(bob, world).status_code == 403
    member(world, bob, WorldRole.VIEWER)
    assert generate(bob, world).status_code == 403
    assert generate(alice, world, reference_ids=["00000000-0000-0000-0000-000000000000"]).status_code == 400
    assert not fake_providers["generate"]
    draft = generate(alice, world).json()
    assert adopt(bob, draft, entity_type).status_code == 404


@pytest.mark.parametrize("role", [WorldRole.OWNER, WorldRole.CO_OWNER])
def test_owner_summary_updates_directly_after_canonical_changes(alice, bob, world_with_type, role):
    world, entity_type = world_with_type
    entity = alice.client.post("/api/entities", headers=alice.headers, json={"world_id": world["id"], "entity_type_id": entity_type["id"], "name": "Guard"}).json()
    author = alice if role == WorldRole.OWNER else bob
    if role == WorldRole.CO_OWNER:
        member(world, bob, role)
    draft = generate(author, world, entity["id"]).json()
    alice.client.patch(f"/api/entities/{entity['id']}", headers=alice.headers, json={"entity_type_id": entity_type["id"], "name": "Changed guard", "summary": "New canon"})
    response = adopt(author, draft, entity_type)
    assert response.status_code == 200, response.text
    assert response.json()["adoption"]["kind"] == "entity"
    with SessionLocal() as db:
        assert db.get(Entity, entity["id"]).summary == "User edited lore"
        assert db.get(Entity, entity["id"]).name == "Changed guard"
        assert db.query(EntityChangeProposal).count() == 0


def test_reference_edits_do_not_block_summary_adoption(alice, world_with_type):
    world, entity_type = world_with_type
    reference = alice.client.post("/api/entities", headers=alice.headers,
        json={"world_id": world["id"], "entity_type_id": entity_type["id"], "name": "Reference"}).json()
    draft = generate(alice, world, reference_ids=[reference["id"]]).json()
    with SessionLocal() as db:
        db.get(Entity, reference["id"]).summary = "Changed reference"
        db.commit()
    response = adopt(alice, draft, entity_type)
    assert response.status_code == 200, response.text
    assert response.json()["adoption"]["kind"] == "entity"
    with SessionLocal() as db:
        assert db.get(Entity, reference["id"]).summary == "Changed reference"


def test_discard_and_provider_error_do_not_save(alice, world_with_type, monkeypatch):
    world, entity_type = world_with_type
    draft = generate(alice, world).json()
    assert alice.client.post(f"/api/assistant/drafts/{draft['id']}/discard", headers=alice.headers).status_code == 204
    assert adopt(alice, draft, entity_type).status_code == 404
    assert alice.client.get(f"/api/assistant/drafts?world_id={world['id']}", headers=alice.headers).json() == []
    def unavailable(*args):
        raise providers.ProviderError("Unavailable")
    monkeypatch.setattr(providers, "generate", unavailable)
    assert generate(alice, world).status_code == 503
    with SessionLocal() as db:
        assert db.query(AiGeneration).count() == 0
        assert db.query(Entity).count() == 0


def test_editor_cannot_approve_and_owner_rejection_does_not_change_world(alice, bob, world_with_type):
    world, entity_type = world_with_type
    member(world, bob, WorldRole.EDITOR)
    draft = generate(bob, world).json()
    submitted = adopt(bob, draft, entity_type).json()
    proposal_id = submitted['adoption']['proposal_id']
    assert submitted['status'] == 'pending'
    assert bob.client.post(f'/api/proposals/entities/{proposal_id}/review', headers=bob.headers,
                           json={'decision': 'approved'}).status_code == 403
    assert alice.client.post(f'/api/proposals/entities/{proposal_id}/review', headers=alice.headers,
                             json={'decision': 'rejected'}).status_code == 200
    rows = bob.client.get(f"/api/assistant/drafts?world_id={world['id']}", headers=bob.headers).json()
    assert rows[0]['status'] == 'rejected'
    assert rows[0]['reviewed_by_id'] == alice.id
    with SessionLocal() as db:
        assert db.query(Entity).count() == 0
        assert db.get(EntityChangeProposal, proposal_id).reviewed_by_id == alice.id
        assert db.get(AiGeneration, draft['id']).reviewed_by_id is None
    assert bob.client.post(f"/api/assistant/drafts/{draft['id']}/discard", headers=bob.headers).status_code == 409


def test_discard_only_deletes_the_authors_unsubmitted_draft(alice, bob, world_with_type):
    world, entity_type = world_with_type
    member(world, bob, WorldRole.EDITOR)
    draft = generate(bob, world).json()
    # Even an owner cannot delete another author's private draft.
    assert alice.client.post(f"/api/assistant/drafts/{draft['id']}/discard", headers=alice.headers).status_code == 404
    assert bob.client.post(f"/api/assistant/drafts/{draft['id']}/discard", headers=bob.headers).status_code == 204
    with SessionLocal() as db:
        assert db.get(AiGeneration, draft['id']) is None
    submitted = generate(bob, world).json()
    result = adopt(bob, submitted, entity_type).json()
    assert bob.client.post(f"/api/assistant/drafts/{submitted['id']}/discard", headers=bob.headers).status_code == 409
    saved = generate(alice, world).json()
    assert adopt(alice, saved, entity_type).json()['status'] == 'saved'
    assert alice.client.post(f"/api/assistant/drafts/{saved['id']}/discard", headers=alice.headers).status_code == 409
    with SessionLocal() as db:
        assert db.get(EntityChangeProposal, result['adoption']['proposal_id']) is not None
        assert db.get(AiGeneration, saved['id']) is not None


def test_legacy_author_discard_is_hidden_but_owner_rejection_remains(alice, world_with_type):
    world, _ = world_with_type
    old = generate(alice, world).json()
    current = generate(alice, world).json()
    with SessionLocal() as db:
        db.get(AiGeneration, old['id']).status = AiGenerationStatus.REJECTED
        db.commit()
    rows = alice.client.get(f"/api/assistant/drafts?world_id={world['id']}", headers=alice.headers).json()
    assert [row['id'] for row in rows] == [current['id']]
    # Cleanup is explicit; listing does not mutate historical records.
    assert alice.client.post(f"/api/assistant/drafts/{old['id']}/discard", headers=alice.headers).status_code == 204


def test_atomic_adoption_rolls_back_on_failure(alice, world_with_type, monkeypatch):
    world, entity_type = world_with_type
    draft = generate(alice, world).json()
    original = routes.create_entity
    def broken(*args):
        original(*args)
        raise RuntimeError("after mutation")
    monkeypatch.setattr(routes, "create_entity", broken)
    with pytest.raises(RuntimeError):
        adopt(alice, draft, entity_type)
    with SessionLocal() as db:
        assert db.query(Entity).count() == 0
        assert db.get(AiGeneration, draft["id"]).status.value == "draft"


def test_adoption_preserves_other_fields_and_rechecks_role(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"],
        "name": "Existing", "body": "Original detailed body"}).json()
    draft = generate(alice, world, entity["id"]).json()
    assert draft["name"] == "Existing"
    assert adopt(alice, draft, entity_type, name="Renamed").status_code == 400
    assert adopt(alice, draft, entity_type).status_code == 200
    with SessionLocal() as db:
        assert db.get(Entity, entity["id"]).body == "Original detailed body"
    member(world, bob, WorldRole.EDITOR)
    draft = generate(bob, world).json()
    with SessionLocal() as db:
        db.query(WorldMember).filter(WorldMember.world_id == world["id"], WorldMember.user_id == bob.id).first().role = WorldRole.VIEWER
        db.commit()
    assert adopt(bob, draft, entity_type).status_code == 403


def test_generation_uses_selected_type_and_prevents_type_switch(alice, world_with_type, fake_providers):
    world, entity_type = world_with_type
    response = generate(alice, world, entity_type_id=entity_type["id"])
    assert response.status_code == 200, response.text
    draft = response.json()
    assert draft["entity_type_id"] == entity_type["id"]
    assert 'Entity type:' in fake_providers["generate"][0]
    assert entity_type["name"] in fake_providers["generate"][0]
    types = alice.client.get(f"/api/worlds/{world['id']}/entity-types", headers=alice.headers).json()
    other = next(item for item in types if item["id"] != entity_type["id"])
    assert adopt(alice, draft, other).status_code == 400
    assert adopt(alice, draft, entity_type).status_code == 200


def test_foreign_generation_type_rejected_before_provider(alice, world_with_type, fake_providers):
    world, _ = world_with_type
    other = alice.create_world(name="Other world")
    types = alice.client.get(f"/api/worlds/{other['id']}/entity-types", headers=alice.headers).json()
    assert generate(alice, world, entity_type_id=types[0]["id"]).status_code == 400
    assert fake_providers["generate"] == []


def stream_events(user, world, **extra):
    response = user.client.post('/api/assistant/generate/stream', headers=user.headers,
                                json={'world_id': world['id'], 'name': 'Festival',
                                      'prompt': 'Write a winter festival', **extra})
    assert response.status_code == 200, response.text
    return [json.loads(line) for line in response.text.splitlines() if line]


def test_stream_finishes_one_draft_and_reuses_approval(alice, bob, world_with_type):
    world, entity_type = world_with_type
    member(world, bob, WorldRole.EDITOR)
    events = stream_events(bob, world, entity_type_id=entity_type['id'])
    assert [event['type'] for event in events] == ['status', 'sources', 'status', 'delta', 'delta', 'done']
    draft = events[-1]['draft']
    assert draft['text'] == ''.join(event['text'] for event in events if event['type'] == 'delta')
    assert draft['sources'] == events[1]['sources']
    with SessionLocal() as db:
        assert db.query(AiGeneration).count() == 1
        assert db.query(Entity).count() == 0
    assert adopt(bob, draft, entity_type).json()['adoption']['kind'] == 'proposal'


def test_stream_rejects_viewer_before_sending_sources(alice, bob, world_with_type):
    world, _ = world_with_type
    member(world, bob, WorldRole.VIEWER)
    response = bob.client.post('/api/assistant/generate/stream', headers=bob.headers,
                               json={'world_id': world['id'], 'prompt': 'Write lore'})
    assert response.status_code == 403


@pytest.mark.parametrize('failure', ['provider', 'timeout', 'revoked'])
def test_stream_failure_never_retains_partial_draft(alice, world_with_type, monkeypatch, failure):
    import anyio
    world, _ = world_with_type
    async def broken(*args):
        yield 'Partial lore'
        if failure == 'timeout':
            await anyio.sleep(1)
        elif failure == 'revoked':
            with SessionLocal() as db:
                db.query(WorldMember).filter(WorldMember.world_id == world['id'], WorldMember.user_id == alice.id).first().role = WorldRole.VIEWER
                db.commit()
        else:
            raise providers.ProviderError('Interrupted')
    if failure == 'timeout':
        monkeypatch.setattr(providers.settings, 'generation_timeout_seconds', 0.1)
    monkeypatch.setattr(providers, 'stream_generate', broken)
    events = stream_events(alice, world)
    assert events[-1]['type'] == 'error'
    assert not any(event['type'] == 'done' for event in events)
    with SessionLocal() as db:
        assert db.query(AiGeneration).count() == 0


def test_disconnect_closes_upstream_and_does_not_save(alice, world_with_type, monkeypatch):
    import anyio
    world, _ = world_with_type
    closed = []
    async def slow(*args):
        try:
            yield 'Partial lore'
            await anyio.sleep_forever()
        finally:
            closed.append(True)
    monkeypatch.setattr(providers, 'stream_generate', slow)
    with SessionLocal() as db:
        response = routes.generate_stream(
            GenerateRequest(world_id=world['id'], name='Festival', prompt='Write lore'),
            db.get(User, alice.id), db)
    async def disconnect():
        ready = anyio.Event()
        async def send(message):
            if b'"type": "delta"' in message.get('body', b''):
                ready.set()
        async def receive():
            await ready.wait()
            return {'type': 'http.disconnect'}
        with anyio.fail_after(3):
            await response({'type': 'http', 'asgi': {'spec_version': '2.0'}}, receive, send)
    asyncio.run(disconnect())
    assert closed == [True]
    with SessionLocal() as db:
        assert db.query(AiGeneration).count() == 0


# --- world_records: a defensive check and a path the fixtures never exercise ----


def test_world_records_rejects_a_nonexistent_world():
    """own_draft and prepare_generation already 404 via require_world_role
    before either call site reaches world_records with a world id a caller
    could produce over HTTP, so this covers the function's own guard
    directly."""
    with SessionLocal() as db:
        with pytest.raises(HTTPException) as excinfo:
            routes.world_records(db, "does-not-exist")
        assert excinfo.value.status_code == 404


def test_world_records_includes_relationships_between_known_entities(alice, world_with_type):
    world, entity_type = world_with_type
    a = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"], "name": "A"}).json()
    b = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"], "name": "B"}).json()
    relationship = alice.client.post("/api/relationships", headers=alice.headers, json={
        "world_id": world["id"], "source_entity_id": a["id"], "target_entity_id": b["id"],
        "label": "knows", "description": ""}).json()

    with SessionLocal() as db:
        records = routes.world_records(db, world["id"])

    key = f"relationship:{relationship['id']}"
    assert key in records
    assert records[key]["source_name"] == "A"
    assert records[key]["target_name"] == "B"


# --- draft_read: legacy lifecycle labels no live draft still carries --------


def test_draft_read_labels_legacy_lifecycle_states(alice, world_with_type):
    world, _ = world_with_type
    draft = generate(alice, world).json()

    with SessionLocal() as db:
        row = db.get(AiGeneration, draft["id"])
        row.status = AiGenerationStatus.REJECTED
        assert routes.draft_read(row, db)["status"] == "discarded"

        row.status = AiGenerationStatus.ACCEPTED
        assert routes.draft_read(row, db)["status"] == "unavailable"


def test_own_draft_rejects_a_legacy_pre_assistant_draft(alice, world_with_type):
    world, _ = world_with_type
    draft = generate(alice, world).json()
    with SessionLocal() as db:
        row = db.get(AiGeneration, draft["id"])
        row.context_snapshot_json = {**row.context_snapshot_json, "assistant_version": 0}
        db.commit()

    response = alice.client.post(f"/api/assistant/drafts/{draft['id']}/discard", headers=alice.headers)

    assert response.status_code == 400
    assert "legacy AI endpoint" in response.json()["detail"]


# --- prepare_generation validation ------------------------------------------


def test_generation_rejects_mismatched_entity_and_type(alice, world_with_type):
    world, entity_type = world_with_type
    entity = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"], "name": "Guard"}).json()
    types = alice.client.get(f"/api/worlds/{world['id']}/entity-types", headers=alice.headers).json()
    other_type = next(item for item in types if item["id"] != entity_type["id"])

    response = generate(alice, world, entity["id"], entity_type_id=other_type["id"])

    assert response.status_code == 400
    assert "do not match" in response.json()["detail"]


def test_generation_rejects_a_world_that_exceeds_the_indexing_limit(alice, world_with_type, monkeypatch):
    world, entity_type = world_with_type
    alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"], "name": "Guard"})
    monkeypatch.setattr(routes.settings, "max_world_chars", 10)

    response = generate(alice, world)

    assert response.status_code == 413


# --- model_context formats every value shape it can receive -----------------


def test_model_context_formats_dict_valued_fields(alice, world_with_type, fake_providers):
    world, entity_type = world_with_type
    entity = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"], "name": "Guard",
        "attributes": {"age": "26", "gender": "Female"},
    }).json()

    generate(alice, world, entity["id"])

    context_text = fake_providers["generate"][0]
    assert "WORLD SETTING" in context_text
    assert "USER-SELECTED REFERENCES — PRIMARY CONTEXT" in context_text
    assert "Prioritize these when answering." in context_text
    assert "age: 26" in context_text
    assert "gender: Female" in context_text


# --- retain_draft: the target can vanish while generation was in flight ----


def test_retain_draft_rejects_a_target_deleted_during_generation(alice, world_with_type):
    world, entity_type = world_with_type
    entity = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"], "name": "Guard"}).json()
    payload = GenerateRequest(world_id=world["id"], entity_id=entity["id"], prompt="Write more")

    with SessionLocal() as db:
        user = db.get(User, alice.id)
        records, selected, target_type = routes.prepare_generation(payload, user, db)
        context = compact_retrieve(world["id"], records, payload.prompt, selected)

    alice.client.delete(f"/api/entities/{entity['id']}", headers=alice.headers)

    with SessionLocal() as db:
        user = db.get(User, alice.id)
        with pytest.raises(HTTPException) as excinfo:
            routes.retain_draft(payload, user, db, context, target_type, "Some generated text")
        assert excinfo.value.status_code == 409


# --- /generate maps a retrieval ValueError to a client error ----------------


def test_generate_maps_a_context_value_error_to_422(alice, world_with_type, monkeypatch):
    world, entity_type = world_with_type
    entity = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"], "name": "Guard", "body": "x" * 5000,
    }).json()
    monkeypatch.setattr(providers.settings, "context_chars", 20)

    response = generate(alice, world, entity["id"])

    assert response.status_code == 422


# --- /generate/stream: empty drafts and unexpected failures -----------------


def test_stream_rejects_a_draft_that_ends_up_empty(alice, world_with_type, monkeypatch):
    async def empty(*args):
        return
        yield  # pragma: no cover - unreachable; keeps this an async generator

    monkeypatch.setattr(providers, "stream_generate", empty)

    events = stream_events(alice, world_with_type[0])

    assert events[-1]["type"] == "error"
    assert "no usable draft" in events[-1]["message"]


def test_stream_catches_unexpected_errors_generically(alice, world_with_type, monkeypatch):
    async def broken(*args):
        yield "Some text"
        raise RuntimeError("boom")

    monkeypatch.setattr(providers, "stream_generate", broken)

    events = stream_events(alice, world_with_type[0])

    assert events[-1]["type"] == "error"
    assert events[-1]["message"] == "Generation could not be completed. Refresh drafts before retrying."


# --- listing drafts is capped -------------------------------------------


def test_listing_drafts_is_capped_at_fifty(alice, world_with_type):
    world, _ = world_with_type
    for _ in range(51):
        assert generate(alice, world).status_code == 200

    rows = alice.client.get(f"/api/assistant/drafts?world_id={world['id']}", headers=alice.headers).json()

    assert len(rows) == 50


# --- adopt: rejection paths past the happy path -----------------------------


def test_adopting_a_manually_rejected_draft_is_blocked(alice, world_with_type):
    world, entity_type = world_with_type
    draft = generate(alice, world).json()
    with SessionLocal() as db:
        db.get(AiGeneration, draft["id"]).status = AiGenerationStatus.REJECTED
        db.commit()

    response = adopt(alice, draft, entity_type)

    assert response.status_code == 409
    assert "cannot be adopted" in response.json()["detail"]


def test_adopting_after_entity_type_rename_uses_current_type(alice, world_with_type):
    world, entity_type = world_with_type
    draft = generate(alice, world, entity_type_id=entity_type["id"]).json()

    with SessionLocal() as db:
        db.get(EntityType, entity_type["id"]).name = "Renamed Type"
        db.commit()

    response = adopt(alice, draft, entity_type)

    assert response.status_code == 200, response.text


# --- request schema validation ----------------------------------------------


def test_generate_rejects_a_whitespace_only_prompt(alice, world_with_type):
    world, _ = world_with_type

    response = generate(alice, world, prompt="   ")

    assert response.status_code == 422


def test_adopt_rejects_whitespace_only_name_or_summary(alice, world_with_type):
    world, entity_type = world_with_type
    draft = generate(alice, world).json()

    response = adopt(alice, draft, entity_type, name="   ")

    assert response.status_code == 422


def test_adopting_an_update_cannot_switch_the_entitys_type(alice, world_with_type):
    world, entity_type = world_with_type
    entity = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"], "name": "Guard"}).json()
    draft = generate(alice, world, entity["id"]).json()
    types = alice.client.get(f"/api/worlds/{world['id']}/entity-types", headers=alice.headers).json()
    other_type = next(item for item in types if item["id"] != entity_type["id"])

    response = adopt(alice, draft, other_type)

    assert response.status_code == 400
    assert "cannot change the entity type" in response.json()["detail"]
