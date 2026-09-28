"""Authenticated entity image resources and detail history."""

import base64


ONE_PIXEL_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
)


def create_entity(user, world, entity_type):
    response = user.client.post(
        "/api/entities",
        headers=user.headers,
        json={
            "world_id": world["id"],
            "entity_type_id": entity_type["id"],
            "name": "Portrait subject",
            "summary": "Has a stored profile image.",
            "attributes": {},
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_upload_list_view_and_download_entity_image(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    uploaded = alice.client.post(
        f"/api/entities/{entity['id']}/resources",
        headers=alice.headers,
        files={"file": ("portrait.png", ONE_PIXEL_PNG, "image/png")},
        data={"title": "Portrait", "is_profile_image": "true"},
    )
    assert uploaded.status_code == 201, uploaded.text
    resource = uploaded.json()
    assert resource["is_profile_image"] is True
    assert resource["file_size"] == len(ONE_PIXEL_PNG)
    assert resource["resource_url"].endswith("/content")

    listing = alice.client.get(
        f"/api/entities/{entity['id']}/resources", headers=alice.headers
    )
    assert listing.status_code == 200
    assert listing.json()[0]["title"] == "Portrait"

    content = alice.client.get(f"/api{resource['resource_url']}", headers=alice.headers)
    assert content.status_code == 200
    assert content.headers["content-type"] == "image/png"
    assert content.content == ONE_PIXEL_PNG

    download = alice.client.get(
        f"/api{resource['resource_url']}", headers=alice.headers, params={"download": True}
    )
    assert download.status_code == 200
    assert download.headers["content-disposition"].startswith("attachment")


def test_new_profile_keeps_old_image_as_resource(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    for name in ("first.png", "second.png"):
        response = alice.client.post(
            f"/api/entities/{entity['id']}/resources",
            headers=alice.headers,
            files={"file": (name, ONE_PIXEL_PNG, "image/png")},
            data={"is_profile_image": "true"},
        )
        assert response.status_code == 201

    resources = alice.client.get(
        f"/api/entities/{entity['id']}/resources", headers=alice.headers
    ).json()
    assert len(resources) == 2
    assert sum(resource["is_profile_image"] for resource in resources) == 1
    assert next(resource for resource in resources if resource["is_profile_image"])["original_filename"] == "second.png"


def test_entity_resources_survive_delete_and_object_restore(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    resource = alice.client.post(
        f"/api/entities/{entity['id']}/resources",
        headers=alice.headers,
        files={"file": ("portrait.png", ONE_PIXEL_PNG, "image/png")},
        data={"is_profile_image": "true"},
    ).json()
    active_version = alice.client.get(
        f"/api/entities/{entity['id']}/versions", headers=alice.headers
    ).json()[0]

    assert alice.client.delete(
        f"/api/entities/{entity['id']}", headers=alice.headers
    ).status_code == 204
    assert alice.client.get(
        f"/api{resource['resource_url']}", headers=alice.headers
    ).status_code == 404

    restored = alice.client.post(
        f"/api/entities/{entity['id']}/versions/{active_version['id']}/rollback",
        headers=alice.headers,
    )
    assert restored.status_code == 200, restored.text
    listing = alice.client.get(
        f"/api/entities/{entity['id']}/resources", headers=alice.headers
    ).json()
    assert [item["id"] for item in listing] == [resource["id"]]
    content = alice.client.get(f"/api{resource['resource_url']}", headers=alice.headers)
    assert content.status_code == 200
    assert content.content == ONE_PIXEL_PNG


def test_rejects_spoofed_or_oversized_images(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    spoofed = alice.client.post(
        f"/api/entities/{entity['id']}/resources",
        headers=alice.headers,
        files={"file": ("not-really.png", b"not an image", "image/png")},
    )
    assert spoofed.status_code == 400

    oversized = alice.client.post(
        f"/api/entities/{entity['id']}/resources",
        headers=alice.headers,
        files={"file": ("huge.png", b"\x89PNG\r\n\x1a\n" + b"0" * (20 * 1024 * 1024), "image/png")},
    )
    assert oversized.status_code == 413


def test_entity_detail_includes_creator_and_version_history(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    assert entity["created_by_name"] == "Alice"
    assert entity["created_at"]

    versions = alice.client.get(
        f"/api/entities/{entity['id']}/versions", headers=alice.headers
    )
    assert versions.status_code == 200
    assert versions.json()[0]["version_no"] == 1
    assert versions.json()[0]["saved_by_name"] == "Alice"


MISSING_ID = "00000000-0000-0000-0000-000000000000"


def test_uploading_to_a_missing_entity_is_404(alice):
    response = alice.client.post(
        f"/api/entities/{MISSING_ID}/resources",
        headers=alice.headers,
        files={"file": ("portrait.png", ONE_PIXEL_PNG, "image/png")},
    )
    assert response.status_code == 404


def test_uploading_an_empty_file_is_rejected(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)

    response = alice.client.post(
        f"/api/entities/{entity['id']}/resources",
        headers=alice.headers,
        files={"file": ("empty.png", b"", "image/png")},
    )

    assert response.status_code == 400
    assert "empty" in response.json()["detail"]


def test_getting_content_for_a_missing_entity_is_404(alice):
    response = alice.client.get(f"/api/entities/{MISSING_ID}/resources/{MISSING_ID}/content", headers=alice.headers)
    assert response.status_code == 404


def test_getting_content_for_a_missing_resource_is_404(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)

    response = alice.client.get(
        f"/api/entities/{entity['id']}/resources/{MISSING_ID}/content", headers=alice.headers
    )

    assert response.status_code == 404


def test_accepts_image_at_expanded_20_mb_limit(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type)
    content = ONE_PIXEL_PNG + b"0" * (20 * 1024 * 1024 - len(ONE_PIXEL_PNG))
    response = alice.client.post(
        f"/api/entities/{entity['id']}/resources",
        headers=alice.headers,
        files={"file": ("large.png", content, "image/png")},
    )
    assert response.status_code == 201, response.text
    assert response.json()["file_size"] == len(content)
