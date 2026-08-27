from collections.abc import Generator

from sqlalchemy import inspect, text
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import settings


connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def init_db() -> None:
    from app.models import seed_entity_type_templates

    Base.metadata.create_all(bind=engine)
    ensure_schema_columns()
    db = SessionLocal()
    try:
        seed_entity_type_templates(db)
    finally:
        db.close()


def ensure_schema_columns() -> None:
    inspector = inspect(engine)
    if "worlds" not in inspector.get_table_names():
        return
    world_columns = {column["name"] for column in inspector.get_columns("worlds")}
    if "visibility" in world_columns:
        with engine.begin() as connection:
            connection.execute(
                text("UPDATE worlds SET visibility = 'public_collaborate' WHERE visibility = 'public'")
            )
        return

    with engine.begin() as connection:
        connection.execute(
            text("ALTER TABLE worlds ADD COLUMN visibility VARCHAR(20) NOT NULL DEFAULT 'private'")
        )


def get_db() -> Generator:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
