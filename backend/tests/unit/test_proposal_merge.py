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


def test_changed_field_paths_reports_added_and_removed_nested_fields_in_sorted_order():
    base = {"attributes": {"age": "26", "title": "Bearer"}, "summary": "Old"}
    proposed = {"attributes": {"age": "27", "home": "Oxford"}, "summary": "Old"}

    assert changed_field_paths(base, proposed) == [
        "attributes.age",
        "attributes.home",
        "attributes.title",
    ]


def test_merge_changed_fields_can_delete_a_nested_field_without_losing_siblings():
    current = {"attributes": {"age": "27", "title": "Bearer", "home": "Oxford"}}
    proposed = {"attributes": {"age": "27", "home": "Oxford"}}

    merged = merge_changed_fields(current, proposed, ["attributes.title"])

    assert merged == {"attributes": {"age": "27", "home": "Oxford"}}


def test_deleting_a_field_conflicts_when_the_current_version_changed_that_field():
    base = {"attributes": {"title": "Bearer"}}
    current = {"attributes": {"title": "Silvertongue"}}
    proposed = {"attributes": {}}

    assert conflicting_field_paths(base, current, proposed) == ["attributes.title"]


def test_merge_ignores_a_deletion_whose_container_is_no_longer_a_dict():
    # attributes was replaced entirely (no longer a dict) since the deletion
    # of attributes.title was proposed; there is nothing left to delete.
    current = {"attributes": "replaced"}

    merged = merge_changed_fields(current, {"attributes": {}}, ["attributes.title"])

    assert merged == {"attributes": "replaced"}


def test_merge_creates_a_missing_intermediate_container_when_setting_a_nested_field():
    current = {}  # no "attributes" key at all yet

    merged = merge_changed_fields(current, {"attributes": {"age": "27"}}, ["attributes.age"])

    assert merged == {"attributes": {"age": "27"}}
