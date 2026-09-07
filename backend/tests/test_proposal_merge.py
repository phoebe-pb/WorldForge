from app.services.proposal_merge import changed_field_paths, conflicting_field_paths, merge_changed_fields


def test_changed_field_paths_tracks_nested_entity_attributes():
    base = {
        "name": "Lyra",
        "summary": "Compass reader",
        "attributes": {"age": "26", "birthday": "July 1"},
    }
    proposed = {
        "name": "Lyra",
        "summary": "Compass reader",
        "attributes": {"age": "27", "birthday": "July 1"},
    }

    assert changed_field_paths(base, proposed) == ["attributes.age"]


def test_non_overlapping_stale_changes_do_not_conflict():
    base = {"attributes": {"age": "26", "birthday": "July 1"}}
    current = {"attributes": {"age": "27", "birthday": "July 1"}}
    proposed = {"attributes": {"age": "26", "birthday": "July 2"}}

    assert conflicting_field_paths(base, current, proposed) == []


def test_overlapping_stale_changes_conflict_on_the_same_field():
    base = {"attributes": {"age": "26", "birthday": "July 1"}}
    current = {"attributes": {"age": "27", "birthday": "July 1"}}
    proposed = {"attributes": {"age": "28", "birthday": "July 2"}}

    assert conflicting_field_paths(base, current, proposed) == ["attributes.age"]


def test_overlapping_field_with_same_final_value_is_not_conflict():
    base = {"attributes": {"age": "26"}}
    current = {"attributes": {"age": "27"}}
    proposed = {"attributes": {"age": "27"}}

    assert conflicting_field_paths(base, current, proposed) == []


def test_merge_changed_fields_preserves_current_unrelated_changes():
    current = {
        "name": "Lyra",
        "summary": "Updated by someone else",
        "attributes": {"age": "27", "birthday": "July 1"},
    }
    proposed = {
        "name": "Lyra",
        "summary": "Original",
        "attributes": {"age": "26", "birthday": "July 2"},
    }

    merged = merge_changed_fields(current, proposed, ["attributes.birthday"])

    assert merged["summary"] == "Updated by someone else"
    assert merged["attributes"] == {"age": "27", "birthday": "July 2"}
