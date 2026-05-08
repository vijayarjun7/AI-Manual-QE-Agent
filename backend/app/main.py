from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.core.config import settings
from app.api.routes import generate, export, zephyr, jira, agent


@asynccontextmanager
async def lifespan(app: FastAPI):
    print(f"Starting {settings.APP_NAME} v{settings.APP_VERSION}")
    yield
    print("Shutting down")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="AI-powered QE agent that converts Jira stories into Zephyr-ready manual test cases",
    lifespan=lifespan,
    # Swagger/ReDoc disabled in production — only available when DEBUG=true
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
    openapi_url="/openapi.json" if settings.DEBUG else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(generate.router, prefix="/api/v1", tags=["Generate"])
app.include_router(export.router, prefix="/api/v1", tags=["Export"])
app.include_router(zephyr.router, prefix="/api/v1", tags=["Zephyr"])
app.include_router(jira.router, prefix="/api/v1", tags=["Jira"])
app.include_router(agent.router, prefix="/api/v1", tags=["Agent"])


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "defaultProvider": settings.DEFAULT_LLM_PROVIDER,
    }
