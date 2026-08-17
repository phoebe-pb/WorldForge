from sqlalchemy.orm import Session

from app.models import Entity, World


def build_world_context(db: Session, world_id: str, entity_id: str | None = None) -> str:
    world = db.get(World, world_id)
    entities = (
        db.query(Entity)
        .filter(Entity.world_id == world_id)
        .order_by(Entity.updated_at.desc())
        .limit(20)
        .all()
    )
    selected = db.get(Entity, entity_id) if entity_id else None

    lines = [
        f"World: {world.name if world else world_id}",
        f"Description: {world.description if world else ''}",
    ]
    if selected:
        lines.extend(
            [
                "",
                f"Selected entity: {selected.name}",
                f"Summary: {selected.summary}",
                f"Body: {selected.body}",
            ]
        )

    lines.append("")
    lines.append("Recent entities:")
    for entity in entities:
        lines.append(f"- {entity.name}: {entity.summary}")
    return "\n".join(lines)
