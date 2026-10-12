"""Updated E8 length and saved-draft contracts, with all providers mocked."""
import json

import pytest

from app.ai_assistant import providers
from app.ai_assistant.retrieval import index
from app.db.session import SessionLocal
from app.models import AiGeneration, WorldMember, WorldRole


@pytest.fixture(autouse=True)
def fake_generation(monkeypatch):
    calls = []
    monkeypatch.setattr(providers, "embed", lambda texts, query=False: [[1.0] + [0.0] * 767 for _ in texts])
    def generate(context, prompt):
        calls.append((context, prompt))
        return "Synthetic summary for contract testing."
    async def stream(context, prompt):
        yield generate(context, prompt)
    monkeypatch.setattr(providers, "generate", generate)
    monkeypatch.setattr(providers, "stream_generate", stream)
    monkeypatch.setattr(providers.settings, "provider", "gemini")
    index.worlds.clear()
    return calls


@pytest.mark.parametrize("stream", [False, True], ids=["json", "stream"])
@pytest.mark.parametrize("update", [False, True], ids=["new-summary", "additional-words"])
@pytest.mark.parametrize("words", [None, 1, 50], ids=["default", "minimum", "explicit"])
def test_summary_length_reaches_model_context_and_overrides_prompt(
    alice, world_with_type, fake_generation, stream, update, words
):
    world, entity_type = world_with_type
    entity = None
    if update:
        created = alice.client.post("/api/entities", headers=alice.headers, json={
            "world_id": world["id"], "entity_type_id": entity_type["id"],
            "name": "Guardian", "summary": "One two three four",
        })
        assert created.status_code == 201, created.text
        entity = created.json()
    payload = {"world_id": world["id"], "entity_type_id": entity_type["id"],
               "entity_id": entity["id"] if entity else None, "name": "Guardian",
               "prompt": "Write exactly 999 words", "requested_words": words}
    suffix = "/stream" if stream else ""
    response = alice.client.post(f"/api/assistant/generate{suffix}", headers=alice.headers, json=payload)
    assert response.status_code == 200, response.text
    if stream:
        events = [json.loads(line) for line in response.text.splitlines()]
        assert events[-1]["type"] == "done", events
    assert len(fake_generation) == 1
    context, prompt = fake_generation[0]
    mode, current = ("update", 4) if update else ("create", 0)
    assert f"[SUMMARY_LENGTH mode={mode} current_words={current} requested_words={words if words is not None else 'default'}]" in context
    messages = providers.messages(context, prompt)
    instruction = messages[0]["content"]
    assert "overrides any conflicting word-count request" in instruction
    if words is None:
        assert "100-150 words" in instruction
    elif update:
        assert f"add approximately {words} words" in instruction
        assert f"approximately {current + words} words in total" in instruction
    else:
        assert f"approximately {words} words" in instruction
    assert "999 words" in messages[1]["content"]
    assert "999" not in instruction
    # A generation must still be a draft, regardless of its length settings.
    entities = alice.client.get(f"/api/entities?world_id={world['id']}", headers=alice.headers)
    assert entities.status_code == 200, entities.text
    assert len(entities.json()) == (1 if update else 0)
    if entity:
        assert alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).json() == entity


@pytest.mark.parametrize("stream", [False, True], ids=["json", "stream"])
@pytest.mark.parametrize("words", [0, -1, 1.5, "many"])
def test_invalid_summary_word_count_is_rejected_before_provider(
    alice, world_with_type, fake_generation, stream, words
):
    suffix = "/stream" if stream else ""
    response = alice.client.post(f"/api/assistant/generate{suffix}", headers=alice.headers, json={
        "world_id": world_with_type[0]["id"], "name": "Guardian",
        "prompt": "A synthetic summary", "requested_words": words,
    })
    assert response.status_code == 422, response.text
    assert any(error["loc"][-1] == "requested_words" for error in response.json()["detail"])
    assert fake_generation == []
    with SessionLocal() as db:
        assert db.query(AiGeneration).count() == 0


@pytest.mark.parametrize("editor", [False, True], ids=["owner", "editor"])
def test_saved_summary_draft_is_reloadable_private_and_does_not_commit(
    alice, bob, world_with_type, editor
):
    world, entity_type = world_with_type
    with SessionLocal() as db:
        db.add(WorldMember(world_id=world["id"], user_id=bob.id, role=WorldRole.EDITOR))
        db.commit()
    author, other = (bob, alice) if editor else (alice, bob)
    generated = author.client.post("/api/assistant/generate", headers=author.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"],
        "name": "Guardian", "prompt": "Write synthetic lore",
    })
    assert generated.status_code == 200, generated.text
    draft = generated.json()
    versions = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json()
    payload = {"name": "Guardian", "entity_type_id": entity_type["id"], "summary": "Edited, still unsubmitted."}
    path = f"/api/assistant/drafts/{draft['id']}"
    saved = author.client.post(f"{path}/save", headers=author.headers, json=payload)
    assert saved.status_code == 200, saved.text
    assert saved.json()["text"] == payload["summary"]
    assert saved.json()["status"] == "draft" and saved.json()["adoption"] is None
    # Reopening uses the actual draft-list API; there is no draft-detail GET.
    listing = author.client.get(f"/api/assistant/drafts?world_id={world['id']}", headers=author.headers)
    assert listing.status_code == 200, listing.text
    assert next(row for row in listing.json() if row["id"] == draft["id"])["text"] == payload["summary"]
    assert other.client.post(f"{path}/save", headers=other.headers, json=payload).status_code == 404
    entities = alice.client.get(f"/api/entities?world_id={world['id']}", headers=alice.headers)
    assert entities.status_code == 200 and entities.json() == []
    proposals = alice.client.get(f"/api/worlds/{world['id']}/proposals", headers=alice.headers)
    assert proposals.status_code == 200 and proposals.json() == []
    assert alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json() == versions
