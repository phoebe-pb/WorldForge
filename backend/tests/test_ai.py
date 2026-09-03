"""AI lore generation.

Covers ai.py lines 22-47. The LLM is always stubbed - no test may reach the
real OpenAI endpoint.
"""

import pytest

import app.api.routes.ai as ai_module
from app.models import AiGenerationStatus, AiGenerationType, WorldRole

MISSING_ID = "00000000-0000-0000-0000-000000000000"


@pytest.fixture
def stub_llm(monkeypatch):
    """Replace the LLM call and record what the route passed to it."""
    calls = []

    def fake_generate(context, user_prompt):
        calls.append({"context": context, "prompt": user_prompt})
        return "Generated lore about the North."

    monkeypatch.setattr(ai_module.llm_service, "generate_world_content", fake_generate)
    return calls


@pytest.fixture
def ai_world(alice, world_with_type):
    """A world containing one entity, ready to generate against."""
    world, entity_type = world_with_type
    entity = alice.client.post(
        "/api/entities",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "entity_type_id": entity_type["id"],
            "name": "Winterfell",
            "summary": "a northern keep",
            "body": "Ancient seat of House Stark.",
            "attributes": {},
        },
    ).json()
    return world, entity


def generate(user, world, prompt="Describe the winter festival", entity_id=None):
    payload = {"world_id": world["id"], "prompt": prompt}
    if entity_id is not None:
        payload["entity_id"] = entity_id
    return user.client.post("/api/ai/generate", headers=user.headers, json=payload)


def add_member(world_id, user_id, role):
    from app.db.session import SessionLocal
    from app.models import WorldMember

    db = SessionLocal()
    try:
        db.add(WorldMember(world_id=world_id, user_id=user_id, role=role))
        db.commit()
    finally:
        db.close()


# --- access control (line 22-27) -------------------------------------------


def test_generate_requires_authentication(client, ai_world):
    world, _ = ai_world
    response = client.post(
        "/api/ai/generate", json={"world_id": world["id"], "prompt": "anything"}
    )
    assert response.status_code == 401


def test_outsider_cannot_generate_in_private_world(bob, ai_world, stub_llm):
    world, _ = ai_world
    assert generate(bob, world).status_code == 403
    assert stub_llm == [], "the LLM must not be called for a rejected request"


def test_viewer_on_public_world_cannot_generate(alice, bob, stub_llm):
    world = alice.create_world(name="Open World", visibility="public_collaborate")
    assert generate(bob, world).status_code == 403
    assert stub_llm == []


@pytest.mark.parametrize("role", [WorldRole.CO_OWNER, WorldRole.EDITOR])
def test_co_owners_and_editors_can_generate(alice, bob, ai_world, stub_llm, role):
    world, _ = ai_world
    add_member(world["id"], bob.id, role)
    assert generate(bob, world).status_code == 200


def test_generate_on_unknown_world_is_not_found(alice, stub_llm):
    response = alice.client.post(
        "/api/ai/generate",
        headers=alice.headers,
        json={"world_id": MISSING_ID, "prompt": "anything"},
    )
    assert response.status_code == 404
    assert response.status_code < 500


# --- entity validation (lines 28-31) ---------------------------------------


def test_entity_from_another_world_is_rejected(alice, ai_world, stub_llm):
    world, _ = ai_world
    other_world = alice.create_world(name="Other World")
    other_types = alice.client.get(
        f"/api/worlds/{other_world['id']}/entity-types", headers=alice.headers
    ).json()
    foreign_entity = alice.client.post(
        "/api/entities",
        headers=alice.headers,
        json={
            "world_id": other_world["id"],
            "entity_type_id": other_types[0]["id"],
            "name": "Elsewhere",
            "summary": "",
            "body": "",
            "attributes": {},
        },
    ).json()

    response = generate(alice, world, entity_id=foreign_entity["id"])
    assert response.status_code == 400
    assert "does not belong" in response.json()["detail"]
    assert stub_llm == []


def test_unknown_entity_is_rejected(alice, ai_world, stub_llm):
    world, _ = ai_world
    response = generate(alice, world, entity_id=MISSING_ID)
    assert response.status_code == 400
    assert stub_llm == []


def test_null_entity_id_is_allowed(alice, ai_world, stub_llm):
    world, _ = ai_world
    assert generate(alice, world, entity_id=None).status_code == 200


# --- the context handed to the model (line 32) ------------------------------


def test_context_includes_world_and_entities(alice, ai_world, stub_llm):
    world, _ = ai_world
    assert generate(alice, world).status_code == 200

    context = stub_llm[0]["context"]
    assert world["name"] in context
    assert "Winterfell" in context
    assert "a northern keep" in context


def test_context_highlights_the_selected_entity(alice, ai_world, stub_llm):
    world, entity = ai_world
    assert generate(alice, world, entity_id=entity["id"]).status_code == 200

    context = stub_llm[0]["context"]
    assert "Selected entity: Winterfell" in context
    assert "Ancient seat of House Stark." in context


def test_context_omits_selection_when_no_entity_given(alice, ai_world, stub_llm):
    world, _ = ai_world
    generate(alice, world)
    assert "Selected entity" not in stub_llm[0]["context"]


def test_context_does_not_leak_other_worlds(alice, ai_world, stub_llm):
    world, _ = ai_world
    other_world = alice.create_world(name="Secret Neighbouring World")
    other_types = alice.client.get(
        f"/api/worlds/{other_world['id']}/entity-types", headers=alice.headers
    ).json()
    alice.client.post(
        "/api/entities",
        headers=alice.headers,
        json={
            "world_id": other_world["id"],
            "entity_type_id": other_types[0]["id"],
            "name": "ClassifiedCity",
            "summary": "",
            "body": "",
            "attributes": {},
        },
    )

    generate(alice, world)
    assert "ClassifiedCity" not in stub_llm[0]["context"]
    assert "Secret Neighbouring World" not in stub_llm[0]["context"]


def test_prompt_is_passed_through_verbatim(alice, ai_world, stub_llm):
    world, _ = ai_world
    generate(alice, world, prompt="Write a festival in 50 words")
    assert stub_llm[0]["prompt"] == "Write a festival in 50 words"


# --- the response and what gets persisted (lines 33-51) ---------------------


def test_response_returns_the_generated_text(alice, ai_world, stub_llm):
    world, _ = ai_world
    body = generate(alice, world).json()
    assert body["generated_text"] == "Generated lore about the North."
    assert body["accepted"] is False
    assert body["id"]


def test_generation_is_persisted_as_an_unaccepted_draft(alice, ai_world, stub_llm):
    from app.db.session import SessionLocal
    from app.models import AiGeneration

    world, entity = ai_world
    body = generate(alice, world, prompt="Describe the feast", entity_id=entity["id"]).json()

    db = SessionLocal()
    try:
        stored = db.get(AiGeneration, body["id"])
        assert stored is not None
        assert stored.status == AiGenerationStatus.DRAFT
        assert stored.accepted is False
        assert stored.generation_type == AiGenerationType.TEXT
        assert stored.world_id == world["id"]
        assert stored.entity_id == entity["id"]
        assert stored.requested_by_id == alice.id
        assert stored.prompt == "Describe the feast"
        assert stored.output_text == "Generated lore about the North."
        assert "Winterfell" in stored.context_snapshot_json["context"]
    finally:
        db.close()


def test_draft_does_not_create_or_modify_any_entity(alice, ai_world, stub_llm):
    """AI output must wait for review - it may not write itself into the world."""
    world, _ = ai_world
    before = alice.client.get(
        "/api/entities", headers=alice.headers, params={"world_id": world["id"]}
    ).json()

    generate(alice, world)

    after = alice.client.get(
        "/api/entities", headers=alice.headers, params={"world_id": world["id"]}
    ).json()
    assert before == after


def test_each_request_stores_a_separate_draft(alice, ai_world, stub_llm):
    world, _ = ai_world
    first = generate(alice, world, prompt="one").json()["id"]
    second = generate(alice, world, prompt="two").json()["id"]
    assert first != second


# --- the unconfigured-key path (llm_service.py lines 13-18) -----------------


def test_missing_api_key_returns_a_placeholder_instead_of_failing(alice, ai_world):
    """conftest clears OPENAI_API_KEY, so this exercises the real fallback."""
    world, _ = ai_world
    response = generate(alice, world, prompt="Describe the winter festival")

    assert response.status_code == 200
    text = response.json()["generated_text"]
    assert "OPENAI_API_KEY" in text
    assert "Describe the winter festival" in text


# --- failure handling -------------------------------------------------------


def test_llm_failure_is_not_handled(alice, ai_world, monkeypatch):
    """Documents that an LLM error escapes the route as a 500.

    A timeout or a 429 from OpenAI currently surfaces as an unhandled
    exception. If the route grows a try/except that maps this to 502/503,
    replace this with an assertion on that status code.
    """

    def boom(context, user_prompt):
        raise RuntimeError("upstream timeout")

    monkeypatch.setattr(ai_module.llm_service, "generate_world_content", boom)

    world, _ = ai_world
    with pytest.raises(RuntimeError):
        generate(alice, world)


# --- LLMService itself, with the network stubbed out ------------------------


class FakeResponse:
    def __init__(self, payload, error=None):
        self._payload = payload
        self._error = error

    def raise_for_status(self):
        if self._error:
            raise self._error

    def json(self):
        return self._payload


@pytest.fixture
def captured_openai_call(monkeypatch):
    """Stub requests.post inside llm_service and capture the outgoing call."""
    import app.services.llm_service as llm_module

    calls = []

    def fake_post(url, headers=None, json=None, timeout=None):
        calls.append({"url": url, "headers": headers, "json": json, "timeout": timeout})
        return FakeResponse({"choices": [{"message": {"content": "Mocked completion."}}]})

    monkeypatch.setattr(llm_module.requests, "post", fake_post)
    return calls


def make_service(api_key="sk-test", model="gpt-4o-mini", temperature=0.4):
    from app.services.llm_service import LLMService

    service = LLMService()
    service.api_key = api_key
    service.model = model
    service.temperature = temperature
    return service


def test_service_returns_placeholder_without_a_key(captured_openai_call):
    service = make_service(api_key=None)
    text = service.generate_world_content("some context", "my prompt")

    assert "OPENAI_API_KEY" in text
    assert "my prompt" in text
    assert captured_openai_call == [], "no HTTP call may be made without a key"


def test_service_returns_the_model_completion(captured_openai_call):
    service = make_service()
    assert service.generate_world_content("ctx", "prompt") == "Mocked completion."


def test_service_sends_the_expected_request(captured_openai_call):
    service = make_service(model="gpt-4o", temperature=0.9)
    service.generate_world_content("WORLD CONTEXT", "USER PROMPT")

    call = captured_openai_call[0]
    assert call["url"] == "https://api.openai.com/v1/chat/completions"
    assert call["headers"]["Authorization"] == "Bearer sk-test"
    assert call["timeout"] == 60
    assert call["json"]["model"] == "gpt-4o"
    assert call["json"]["temperature"] == 0.9

    system, user = call["json"]["messages"]
    assert system["role"] == "system"
    assert user["role"] == "user"
    assert "WORLD CONTEXT" in user["content"]
    assert "USER PROMPT" in user["content"]


def test_service_propagates_http_errors(monkeypatch):
    import app.services.llm_service as llm_module

    def failing_post(*args, **kwargs):
        return FakeResponse({}, error=RuntimeError("429 Too Many Requests"))

    monkeypatch.setattr(llm_module.requests, "post", failing_post)

    with pytest.raises(RuntimeError, match="429"):
        make_service().generate_world_content("ctx", "prompt")
