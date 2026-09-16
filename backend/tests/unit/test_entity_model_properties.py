"""Entity.attributes/.body setters: defined on the model but never called by
any route today (every route mutates attributes_json directly instead), so
no integration test exercises them. Covered directly here in case future
code - a script, a migration, a new route - starts using them.
"""

from app.models import Entity


def test_setting_attributes_preserves_the_existing_body():
    entity = Entity()
    entity.attributes_json = {"age": "26", "_body": "Existing lore"}

    entity.attributes = {"age": "27"}

    assert entity.attributes == {"age": "27"}
    assert entity.body == "Existing lore"


def test_setting_body_adds_or_clears_the_hidden_field_without_touching_attributes():
    entity = Entity()
    entity.attributes_json = {"age": "26"}

    entity.body = "New lore"
    assert entity.body == "New lore"
    assert entity.attributes == {"age": "26"}

    entity.body = ""
    assert entity.body == ""
    assert "_body" not in entity.attributes_json
