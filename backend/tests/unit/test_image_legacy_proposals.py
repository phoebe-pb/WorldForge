"""Historical image identifiers must remain comparable through shared proposal rules."""
from types import SimpleNamespace

import pytest

from app.ai_assistant.image_proposals import base_image_state, current_image_state, image_changes, image_conflicts, resolve_image_state


@pytest.mark.parametrize("entity_id,snapshot,expected", [
    ("e1", {"base_profiles": ["r1"]}, "/entities/e1/resources/r1/content"),
    ("e1", {"base_profiles": []}, ""),
    (None, {"base_cover": "stamp"}, "/worlds/w1/cover?v=stamp"),
    (None, {}, ""),
    ("e1", {"base_image": "explicit"}, "explicit"),
])
def test_legacy_baselines_preserve_image_identity(entity_id, snapshot, expected):
    assert base_image_state(SimpleNamespace(entity_id=entity_id, world_id="w1", context_snapshot_json=snapshot)) == {"image": expected}


@pytest.mark.parametrize("entity_id,has_resource,has_stamp", [("e1", True, False), ("e1", False, False), (None, False, True), (None, False, False)])
def test_legacy_current_state_uses_resource_id_or_cover_timestamp(monkeypatch, entity_id, has_resource, has_stamp):
    from datetime import datetime
    from app.ai_assistant import image_proposals
    stamp = datetime(2026, 1, 1) if has_stamp else None
    state = {"image": "content-hash", "target_version": 3, "target_available": True,
             "resource": SimpleNamespace(id="r1") if has_resource else None,
             "world": SimpleNamespace(cover_image_updated_at=stamp)}
    monkeypatch.setattr(image_proposals, "target_image", lambda *args, **kwargs: state)
    draft = SimpleNamespace(entity_id=entity_id, world_id="w1", context_snapshot_json={})
    result = current_image_state(None, draft, lock=True)
    expected = "/entities/e1/resources/r1/content" if has_resource else f"/worlds/w1/cover?v={stamp.isoformat()}" if has_stamp else ""
    assert result == {"image": expected, "target_version": 3, "target_available": True}


@pytest.mark.parametrize("selected", ["current", "proposed"])
def test_resolution_records_current_baseline_and_compares_only_image_slot(selected):
    current = {"image": "current", "target_version": 4}
    result = resolve_image_state(current, selected)
    assert result["status"] == "resolved"
    assert result["resolution_base_snapshot"] == {"image": "current"}
    assert result["resolved_snapshot"] == {"image": selected}
    assert result["resolved_against_version_no"] == 4
    draft = SimpleNamespace(id="d1", entity_id=None, world_id="w1", context_snapshot_json={"base_image": "old", "proposal": result})
    assert image_conflicts(draft, current) == []
    assert image_changes(draft) == ([] if selected == "current" else ["image"])
