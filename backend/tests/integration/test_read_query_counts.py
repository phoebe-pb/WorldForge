"""Bound database round trips on populated read paths (no external services)."""
from contextlib import contextmanager
import os
from time import perf_counter, sleep

import pytest
from sqlalchemy import event

from app.ai_assistant.routes import world_records
from app.db.session import SessionLocal, engine
from app.models import Entity, EntityType, User


@contextmanager
def measured_queries():
    statements = []
    delay = float(os.environ.get("READ_QUERY_DELAY_MS", "0")) / 1000

    def before_execute(conn, cursor, statement, parameters, context, executemany):
        if statement.lstrip().upper().startswith("SELECT"):
            statements.append(statement)
            if delay:
                sleep(delay)

    event.listen(engine, "before_cursor_execute", before_execute)
    started = perf_counter()
    try:
        yield statements
    finally:
        event.remove(engine, "before_cursor_execute", before_execute)
        print(f" {len(statements)} SELECTs, {(perf_counter() - started) * 1000:.1f} ms")


@pytest.mark.parametrize("read_path", ["entities", "workspace", "entity-types", "assistant"])
def test_populated_reads_have_bounded_query_counts(alice, read_path):
    world = alice.create_world()
    world_id = world["id"]
    with SessionLocal() as db:
        types = db.query(EntityType).filter_by(world_id=world_id).all()
        for number in range(20):
            author = User(email=f"author{number}@test.com", username=f"Author {number}", password_hash="unused")
            db.add(author)
            db.flush()
            db.add(Entity(world_id=world_id, entity_type_id=types[number % len(types)].id,
                          name=f"Entity {number}", summary="Sample summary",
                          created_by_id=author.id, updated_by_id=author.id))
        db.commit()

    with measured_queries() as statements:
        if read_path == "assistant":
            with SessionLocal() as db:
                records = world_records(db, world_id)
                assert len(records) == 21
                assert all(value["schema"] for key, value in records.items() if key.startswith("entity:"))
        else:
            path = f"/api/entities?world_id={world_id}" if read_path == "entities" else f"/api/worlds/{world_id}/{read_path}"
            response = alice.client.get(path, headers=alice.headers)
            assert response.status_code == 200, response.text
            data = response.json()
            if read_path != "entity-types":
                entities = data["entities"] if read_path == "workspace" else data
                assert len(entities) == 20
                assert {entity["created_by_name"] for entity in entities} == {f"Author {i}" for i in range(20)}
            else:
                assert data and all(item["field_schema"] for item in data)
    assert len(statements) <= 8, f"{read_path} issued {len(statements)} SELECTs"
