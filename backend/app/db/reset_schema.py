from sqlalchemy import inspect, text

from app.db.session import Base, SessionLocal, engine
from app.models import seed_entity_type_templates


def reset_schema() -> None:
    with engine.begin() as connection:
        if engine.dialect.name == "postgresql":
            inspector = inspect(connection)
            for table_name in inspector.get_table_names(schema="public"):
                connection.execute(text(f'DROP TABLE IF EXISTS "{table_name}" CASCADE'))
            for enum_name in inspector.get_enums(schema="public"):
                connection.execute(text(f'DROP TYPE IF EXISTS "{enum_name["name"]}" CASCADE'))
        else:
            Base.metadata.drop_all(bind=connection)
        Base.metadata.create_all(bind=connection)

    db = SessionLocal()
    try:
        seed_entity_type_templates(db)
    finally:
        db.close()


if __name__ == "__main__":
    reset_schema()
    print("Database schema reset complete.")
