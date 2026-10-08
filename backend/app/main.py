from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import ai, auth, entities, forums, notifications, proposals, relationships, worlds
from app.ai_assistant.routes import router as assistant_router
from app.ai_assistant.image_routes import router as image_assistant_router
from app.core.config import settings
from app.db.session import init_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.app_name,
        description="AI-assisted collaborative worldbuilding platform",
        version="0.1.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            settings.frontend_origin,
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
    app.include_router(worlds.router, prefix="/api/worlds", tags=["worlds"])
    app.include_router(entities.router, prefix="/api/entities", tags=["entities"])
    app.include_router(relationships.router, prefix="/api/relationships", tags=["relationships"])
    app.include_router(relationships.graph_router, prefix="/api/worlds", tags=["knowledge-graph"])
    app.include_router(proposals.router, prefix="/api", tags=["proposals"])
    app.include_router(ai.router, prefix="/api/ai", tags=["ai"])
    app.include_router(assistant_router)
    app.include_router(image_assistant_router)
    app.include_router(notifications.router, prefix="/api/notifications", tags=["notifications"])
    app.include_router(forums.router, prefix="/api/forums", tags=["forums"])

    @app.get("/api/health")
    def health_check():
        return {"status": "healthy", "service": settings.app_name}

    return app


app = create_app()
