"""Cover selection uses local excerpts and mocked embeddings, never paid APIs."""
import pytest

from app.ai_assistant import providers
from app.ai_assistant.image_context import cover_context


@pytest.fixture
def records(monkeypatch):
    monkeypatch.setattr(providers, "embed", lambda texts, query=False: [[1.0] for _ in texts])
    return {
        "world": {"name": "Winter Realm", "description": "A snowy world without magic."},
        "entity:bridge": {"name": "Snow Bridge", "type": "Location", "summary": "A stone bridge covered in snow."},
        "entity:castle": {"name": "Snow Castle", "type": "Building", "summary": "Snow covers the castle towers."},
        "entity:desert": {"name": "Desert", "type": "Environment", "summary": "A remote sandy desert."},
        "entity:mira": {"name": "Mira", "type": "Character", "summary": "Mira guards the snow bridge.",
                        "body": "Mira was born in a distant city. Her silver hair shines in the light.",
                        "attributes": {"eye color": "green", "occupation": "guard"}},
        "entity:sol": {"name": "Sol", "type": "Character", "summary": "Sol guards the castle."},
        "relationship:r": {"name": "rival of", "source_id": "mira", "target_id": "sol",
                           "source_name": "Mira", "target_name": "Sol", "description": "They duel on the bridge."},
    }


def test_cover_automatically_uses_only_two_scene_environment_records(records):
    context = cover_context("cover-scene", records, "Snow bridge and castle towers", [], 24000)
    assert set(context.supplied) == {"world", "entity:bridge", "entity:castle"}
    assert context.supplied["world"] == records["world"]
    assert context.origins["entity:bridge"] == "retrieved"
    assert "relationship:r" not in context.records


def test_selected_character_keeps_visual_description_without_biography_or_relationships(records):
    context = cover_context("cover-selected", records, "Snow bridge at dusk", ["mira"], 24000,
                            query="Snow bridge at dusk. History and family of Mira.")
    character = context.supplied["entity:mira"]
    assert context.origins["entity:mira"] == "selected"
    assert "silver hair" in character["description"]
    assert "green" in character["description"]
    assert "born" not in character["description"]
    assert "occupation" not in character["description"]
    assert "body" not in character and "attributes" not in character
    assert "relationship:r" not in context.supplied and "entity:sol" not in context.supplied
    assert context.records["entity:mira"] == records["entity:mira"]


def test_explicit_scene_can_use_relationships_and_biography(records):
    context = cover_context("cover-explicit", records, "Mira and Sol duel on the snow bridge during Mira's childhood", ["mira"], 24000)
    assert "born" in context.supplied["entity:mira"]["description"]
    relationship = context.supplied["relationship:r"]
    assert relationship["source_name"] == "Mira" and relationship["target_name"] == "Sol"
    assert context.origins["relationship:r"] == "selected_relationship"


def test_cover_without_scenery_does_not_fill_slots_with_characters(records):
    records = {key: value for key, value in records.items() if key in {"world", "entity:mira", "entity:sol", "relationship:r"}}
    context = cover_context("cover-no-scenery", records, "Create a cover", [], 24000)
    assert context.supplied == {"world": records["world"]}


def test_cover_is_not_limited_by_shared_text_summary_budget(records, monkeypatch):
    monkeypatch.setattr(providers.settings, "context_chars", 1000)
    records["world"]["description"] = "A winter realm. " * 600
    context = cover_context("cover-long-world", records, "Snow bridge", [], 24000)
    assert context.supplied["world"] == records["world"]


def test_two_named_characters_do_not_request_their_relationship(records):
    context = cover_context("cover-no-relation", records, "Mira and Sol reading at the snow bridge", ["mira", "sol"], 24000)
    assert "relationship:r" not in context.supplied


def test_requested_action_does_not_expand_unrelated_relationships(records):
    context = cover_context("cover-action", records, "Mira fights a stranger at the bridge", ["mira"], 24000)
    assert "relationship:r" not in context.supplied


def test_chinese_scenery_and_visual_descriptions_are_supported(records):
    records["entity:bridge"].update(name="雪桥", type="地点", summary="雪桥由白色石头建成。")
    records["entity:mira"].update(name="米拉", summary="米拉出生在远方。她有银色头发。", body="")
    context = cover_context("cover-chinese", records, "米拉站在雪桥上", ["mira"], 24000)
    assert "entity:bridge" in context.supplied
    assert "银色头发" in context.supplied["entity:mira"]["description"]
    assert "出生" not in context.supplied["entity:mira"]["description"]


def test_excerpt_empty_budget_and_truncation_preserve_original_text():
    from app.ai_assistant.image_context import excerpt
    assert excerpt("A silver tower.", 0) == ""
    assert excerpt("A silver tower beside a river.", 8) == "A silve…"
    assert len(excerpt("A silver tower beside a river.", 8)) == 8


def test_cover_context_rejects_oversized_background(records):
    data = {**records, "world": {"name": "Huge", "description": "x"*1000}}
    with pytest.raises(ValueError, match="context limit"):
        cover_context("oversized", data, "A city", [], budget=100)


def test_duplicate_ranked_scene_does_not_consume_second_reference_slot(records, monkeypatch):
    from types import SimpleNamespace
    from app.ai_assistant import image_context
    monkeypatch.setattr(image_context, "ranked_chunks", lambda *args: [
        SimpleNamespace(source="entity:bridge"), SimpleNamespace(source="entity:bridge"), SimpleNamespace(source="entity:castle")])
    context = cover_context("duplicates", records, "snow", [], budget=24000)
    assert context.origins["entity:bridge"] == "retrieved"
    assert context.origins["entity:castle"] == "retrieved"
    assert len([origin for origin in context.origins.values() if origin == "retrieved"]) == 2
