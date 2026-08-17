import json
import threading
import uuid
from copy import deepcopy
from datetime import datetime, timezone
from pathlib import Path


DEFAULT_ENTITY_TYPES = ["Character", "Location", "Faction", "Item", "Event"]


class JsonStore:
    def __init__(self, path: Path):
        self.path = path
        self._lock = threading.Lock()
        self.path.parent.mkdir(parents=True, exist_ok=True)
        if not self.path.exists():
            self._write(self._empty())

    def _empty(self) -> dict:
        return {
            "users": [],
            "worlds": [],
            "world_members": [],
            "entity_types": [],
            "entities": [],
            "entity_versions": [],
            "ai_generations": [],
        }

    def _read(self) -> dict:
        with self.path.open("r", encoding="utf-8") as file:
            return json.load(file)

    def _write(self, data: dict) -> None:
        with self.path.open("w", encoding="utf-8") as file:
            json.dump(data, file, indent=2)

    def _now(self) -> str:
        return datetime.now(timezone.utc).isoformat()

    def _id(self) -> str:
        return str(uuid.uuid4())

    def create_user(self, email: str, display_name: str, password_hash: str) -> dict:
        with self._lock:
            data = self._read()
            normalized_email = email.lower()
            if self.find_user_by_email(normalized_email, data):
                raise ValueError("Email is already registered")
            user = {
                "id": self._id(),
                "email": normalized_email,
                "display_name": display_name,
                "password_hash": password_hash,
                "created_at": self._now(),
            }
            data["users"].append(user)
            self._write(data)
            return deepcopy(user)

    def find_user_by_email(self, email: str, data: dict | None = None) -> dict | None:
        data = data or self._read()
        normalized_email = email.lower()
        return next((user for user in data["users"] if user["email"] == normalized_email), None)

    def find_user_by_id(self, user_id: str) -> dict | None:
        data = self._read()
        return next((user for user in data["users"] if user["id"] == user_id), None)

    def update_user_password(self, email: str, password_hash: str) -> dict | None:
        with self._lock:
            data = self._read()
            user = self.find_user_by_email(email, data)
            if not user:
                return None
            user["password_hash"] = password_hash
            user["updated_at"] = self._now()
            self._write(data)
            return deepcopy(user)

    def user_public(self, user: dict) -> dict:
        return {
            "id": user["id"],
            "email": user["email"],
            "display_name": user["display_name"],
        }

    def list_worlds_for_user(self, user_id: str) -> list[dict]:
        data = self._read()
        memberships = {
            member["world_id"]: member["role"]
            for member in data["world_members"]
            if member["user_id"] == user_id
        }
        worlds = [
            {**world, "role": memberships[world["id"]]}
            for world in data["worlds"]
            if world["id"] in memberships
        ]
        return sorted(worlds, key=lambda item: item["created_at"], reverse=True)

    def create_world(self, name: str, description: str, user_id: str) -> dict:
        with self._lock:
            data = self._read()
            now = self._now()
            world = {
                "id": self._id(),
                "name": name,
                "description": description,
                "created_by_id": user_id,
                "created_at": now,
                "updated_at": now,
            }
            data["worlds"].append(world)
            data["world_members"].append(
                {
                    "id": self._id(),
                    "world_id": world["id"],
                    "user_id": user_id,
                    "role": "owner",
                }
            )
            for layer_order, type_name in enumerate(DEFAULT_ENTITY_TYPES, 1):
                data["entity_types"].append(
                    {
                        "id": self._id(),
                        "world_id": world["id"],
                        "name": type_name,
                        "description": "",
                        "layer_order": layer_order,
                        "field_schema": {},
                    }
                )
            self._write(data)
            return {**deepcopy(world), "role": "owner"}

    def get_world(self, world_id: str) -> dict | None:
        data = self._read()
        return next((world for world in data["worlds"] if world["id"] == world_id), None)

    def delete_world(self, world_id: str) -> bool:
        with self._lock:
            data = self._read()
            world_exists = any(world["id"] == world_id for world in data["worlds"])
            if not world_exists:
                return False

            entity_ids = {
                entity["id"]
                for entity in data["entities"]
                if entity["world_id"] == world_id
            }
            data["worlds"] = [world for world in data["worlds"] if world["id"] != world_id]
            data["world_members"] = [
                member for member in data["world_members"] if member["world_id"] != world_id
            ]
            data["entity_types"] = [
                item for item in data["entity_types"] if item["world_id"] != world_id
            ]
            data["entities"] = [
                entity for entity in data["entities"] if entity["world_id"] != world_id
            ]
            data["entity_versions"] = [
                version for version in data["entity_versions"] if version["entity_id"] not in entity_ids
            ]
            data["ai_generations"] = [
                generation for generation in data["ai_generations"] if generation["world_id"] != world_id
            ]
            self._write(data)
            return True

    def get_membership(self, world_id: str, user_id: str) -> dict | None:
        data = self._read()
        return next(
            (
                member
                for member in data["world_members"]
                if member["world_id"] == world_id and member["user_id"] == user_id
            ),
            None,
        )

    def list_entity_types(self, world_id: str) -> list[dict]:
        data = self._read()
        entity_types = [item for item in data["entity_types"] if item["world_id"] == world_id]
        return sorted(entity_types, key=lambda item: item["layer_order"])

    def create_entity_type(self, world_id: str, payload: dict) -> dict:
        with self._lock:
            data = self._read()
            entity_type = {
                "id": self._id(),
                "world_id": world_id,
                "name": payload["name"],
                "description": payload.get("description", ""),
                "layer_order": payload.get("layer_order", 0),
                "field_schema": payload.get("field_schema", {}),
            }
            data["entity_types"].append(entity_type)
            self._write(data)
            return deepcopy(entity_type)

    def list_entities(self, world_id: str, query: str | None = None) -> list[dict]:
        data = self._read()
        entities = [entity for entity in data["entities"] if entity["world_id"] == world_id]
        if query:
            needle = query.lower()
            entities = [
                entity
                for entity in entities
                if needle in entity["name"].lower()
                or needle in entity.get("summary", "").lower()
                or needle in entity.get("body", "").lower()
            ]
        return sorted(entities, key=lambda item: item["updated_at"], reverse=True)

    def get_entity(self, entity_id: str) -> dict | None:
        data = self._read()
        return next((entity for entity in data["entities"] if entity["id"] == entity_id), None)

    def entity_type_belongs_to_world(self, entity_type_id: str, world_id: str) -> bool:
        data = self._read()
        return any(
            item["id"] == entity_type_id and item["world_id"] == world_id
            for item in data["entity_types"]
        )

    def create_entity(self, payload: dict, user_id: str) -> dict:
        with self._lock:
            data = self._read()
            now = self._now()
            entity = {
                "id": self._id(),
                "world_id": payload["world_id"],
                "entity_type_id": payload["entity_type_id"],
                "name": payload["name"],
                "summary": payload.get("summary", ""),
                "body": payload.get("body", ""),
                "attributes": payload.get("attributes", {}),
                "created_by_id": user_id,
                "current_version": 1,
                "created_at": now,
                "updated_at": now,
            }
            data["entities"].append(entity)
            data["entity_versions"].append(
                {
                    "id": self._id(),
                    "entity_id": entity["id"],
                    "version_number": 1,
                    "snapshot": self.entity_snapshot(entity),
                    "created_by_id": user_id,
                    "created_at": now,
                }
            )
            self._write(data)
            return deepcopy(entity)

    def update_entity(self, entity_id: str, payload: dict, user_id: str) -> dict | None:
        with self._lock:
            data = self._read()
            entity = next((item for item in data["entities"] if item["id"] == entity_id), None)
            if not entity:
                return None

            entity["entity_type_id"] = payload["entity_type_id"]
            entity["name"] = payload["name"]
            entity["summary"] = payload.get("summary", "")
            entity["body"] = payload.get("body", "")
            entity["attributes"] = payload.get("attributes", {})
            entity["current_version"] = entity.get("current_version", 1) + 1
            entity["updated_at"] = self._now()
            data["entity_versions"].append(
                {
                    "id": self._id(),
                    "entity_id": entity["id"],
                    "version_number": entity["current_version"],
                    "snapshot": self.entity_snapshot(entity),
                    "created_by_id": user_id,
                    "created_at": entity["updated_at"],
                }
            )
            self._write(data)
            return deepcopy(entity)

    def delete_entity(self, entity_id: str) -> bool:
        with self._lock:
            data = self._read()
            entity_exists = any(entity["id"] == entity_id for entity in data["entities"])
            if not entity_exists:
                return False

            data["entities"] = [entity for entity in data["entities"] if entity["id"] != entity_id]
            data["entity_versions"] = [
                version for version in data["entity_versions"] if version["entity_id"] != entity_id
            ]
            data["ai_generations"] = [
                generation for generation in data["ai_generations"] if generation.get("entity_id") != entity_id
            ]
            self._write(data)
            return True

    def entity_snapshot(self, entity: dict) -> dict:
        return {
            "name": entity["name"],
            "summary": entity.get("summary", ""),
            "body": entity.get("body", ""),
            "attributes": entity.get("attributes", {}),
            "entity_type_id": entity["entity_type_id"],
        }

    def create_ai_generation(
        self,
        world_id: str,
        entity_id: str | None,
        prompt: str,
        generated_text: str,
        user_id: str,
    ) -> dict:
        with self._lock:
            data = self._read()
            generation = {
                "id": self._id(),
                "world_id": world_id,
                "entity_id": entity_id,
                "prompt": prompt,
                "generated_text": generated_text,
                "accepted": False,
                "requested_by_id": user_id,
                "created_at": self._now(),
            }
            data["ai_generations"].append(generation)
            self._write(data)
            return deepcopy(generation)

    def build_world_context(self, world_id: str, entity_id: str | None = None) -> str:
        world = self.get_world(world_id)
        entities = self.list_entities(world_id)[:20]
        selected = self.get_entity(entity_id) if entity_id else None

        lines = [
            f"World: {world['name'] if world else world_id}",
            f"Description: {world['description'] if world else ''}",
        ]
        if selected:
            lines.extend(
                [
                    "",
                    f"Selected entity: {selected['name']}",
                    f"Summary: {selected.get('summary', '')}",
                    f"Body: {selected.get('body', '')}",
                ]
            )

        lines.append("")
        lines.append("Recent entities:")
        for entity in entities:
            lines.append(f"- {entity['name']}: {entity.get('summary', '')}")
        return "\n".join(lines)


store = JsonStore(Path(__file__).resolve().parents[2] / "data" / "dev_store.json")
