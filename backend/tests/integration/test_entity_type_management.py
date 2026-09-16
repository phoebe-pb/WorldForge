"""Settled predefined schemas, visual metadata, and custom-type limits."""

from app.db.session import SessionLocal
from app.models import Entity, EntityType, EntityTypeKind, EntityTypeTemplate, seed_entity_type_templates


EXPECTED_FIELDS = {
    "Character": ["name", "age", "gender", "species", "occupation_role", "summary"],
    "Location": ["name", "type", "region", "climate", "terrain", "summary"],
    "Faction": ["name", "type", "ideology_values", "goals_agenda", "status", "summary"],
    "Organisation": ["name", "type", "purpose_function", "structure", "status", "summary"],
}


def test_world_receives_only_settled_predefined_types(alice):
    world = alice.create_world()
    response = alice.client.get(f"/api/worlds/{world['id']}/entity-types", headers=alice.headers)
    assert response.status_code == 200
    types = response.json()
    assert {entity_type["name"] for entity_type in types} == set(EXPECTED_FIELDS)

    for entity_type in types:
        ordered_fields = sorted(
            entity_type["field_schema"],
            key=lambda key: entity_type["field_schema"][key]["display_order"],
        )
        assert ordered_fields == EXPECTED_FIELDS[entity_type["name"]]
        assert entity_type["field_schema"]["name"]["required"] is True
        assert all(field["data_type"] == "text" for field in entity_type["field_schema"].values())


def test_unused_legacy_seeded_type_is_removed_instead_of_becoming_custom(alice):
    world = alice.create_world()
    with SessionLocal() as db:
        template = EntityTypeTemplate(
            key="item",
            display_name="Item",
            description="Deprecated predefined type",
            color="#2563EB",
            display_size=24,
        )
        db.add(template)
        db.flush()
        db.add(
            EntityType(
                world_id=world["id"],
                template_id=template.id,
                name="Item",
                type_kind=EntityTypeKind.PREDEFINED,
                created_by_id=alice.id,
            )
        )
        db.commit()

        seed_entity_type_templates(db)

        assert db.query(EntityType).filter(EntityType.world_id == world["id"], EntityType.name == "Item").first() is None
        assert db.query(EntityTypeTemplate).filter(EntityTypeTemplate.key == "item").first() is None


def test_used_legacy_seeded_type_preserves_entities_as_custom(alice):
    world = alice.create_world()
    with SessionLocal() as db:
        template = EntityTypeTemplate(
            key="item",
            display_name="Item",
            description="Deprecated predefined type",
            color="#2563EB",
            display_size=24,
        )
        db.add(template)
        db.flush()
        legacy_type = EntityType(
            world_id=world["id"],
            template_id=template.id,
            name="Item",
            type_kind=EntityTypeKind.PREDEFINED,
            created_by_id=alice.id,
        )
        db.add(legacy_type)
        db.flush()
        db.add(
            Entity(
                world_id=world["id"],
                entity_type_id=legacy_type.id,
                name="Existing relic",
                summary="Must not be deleted by a type migration.",
                attributes_json={},
                created_by_id=alice.id,
                updated_by_id=alice.id,
            )
        )
        db.commit()

        seed_entity_type_templates(db)
        db.refresh(legacy_type)

        assert legacy_type.type_kind == EntityTypeKind.CUSTOM
        assert legacy_type.template_id is None
        assert db.query(Entity).filter(Entity.entity_type_id == legacy_type.id).count() == 1


def test_predefined_visual_size_order_and_colours(alice):
    world = alice.create_world()
    types = alice.client.get(f"/api/worlds/{world['id']}/entity-types", headers=alice.headers).json()
    by_name = {entity_type["name"]: entity_type for entity_type in types}

    assert by_name["Character"]["display_size"] < by_name["Organisation"]["display_size"]
    assert by_name["Organisation"]["display_size"] < by_name["Faction"]["display_size"]
    assert by_name["Faction"]["display_size"] < by_name["Location"]["display_size"]
    assert all(entity_type["color"].startswith("#") for entity_type in types)


def test_custom_type_has_only_name_and_summary_and_creator_colour(alice):
    world = alice.create_world()
    created_type = alice.client.post(
        f"/api/worlds/{world['id']}/entity-types",
        headers=alice.headers,
        json={"name": "Artefact", "color": "#567D69"},
    )
    assert created_type.status_code == 201
    custom_type = created_type.json()
    assert custom_type["type_kind"] == "custom"
    assert custom_type["color"] == "#567D69"
    assert custom_type["display_size"] == 24
    assert list(custom_type["field_schema"]) == ["name", "summary"]

    rejected = alice.client.post(
        "/api/entities",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "entity_type_id": custom_type["id"],
            "name": "The Crown",
            "summary": "A royal artefact.",
            "attributes": {"material": "Gold"},
        },
    )
    assert rejected.status_code == 400


def test_custom_type_saves_creator_selected_node_size(alice):
    world = alice.create_world()
    response = alice.client.post(
        f"/api/worlds/{world['id']}/entity-types",
        headers=alice.headers,
        json={"name": "Creature", "color": "#B45F67", "display_size": 41},
    )
    assert response.status_code == 201
    assert response.json()["display_size"] == 41

    too_large = alice.client.post(
        f"/api/worlds/{world['id']}/entity-types",
        headers=alice.headers,
        json={"name": "Too Large", "color": "#B45F67", "display_size": 49},
    )
    assert too_large.status_code == 422


def test_creating_a_custom_type_with_a_whitespace_only_name_is_rejected(alice):
    world = alice.create_world()
    response = alice.client.post(
        f"/api/worlds/{world['id']}/entity-types", headers=alice.headers, json={"name": "   "}
    )

    assert response.status_code == 422


def test_creating_a_custom_type_with_a_duplicate_name_is_rejected(alice):
    world = alice.create_world()
    response = alice.client.post(
        f"/api/worlds/{world['id']}/entity-types", headers=alice.headers, json={"name": "Character"}
    )

    assert response.status_code == 409
    assert "already exists" in response.json()["detail"]


def test_predefined_type_rejects_undeclared_or_non_text_attributes(alice, world_with_type):
    world, entity_type = world_with_type
    for attributes in ({"unknown": "value"}, {"age": 87}):
        response = alice.client.post(
            "/api/entities",
            headers=alice.headers,
            json={
                "world_id": world["id"],
                "entity_type_id": entity_type["id"],
                "name": "Aragorn",
                "attributes": attributes,
            },
        )
        assert response.status_code == 400
