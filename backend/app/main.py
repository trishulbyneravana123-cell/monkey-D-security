"""PRIVACYX FastAPI application entrypoint."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import (
    routes_dashboard,
    routes_health,
    routes_history,
    routes_metadata,
    routes_redact,
    routes_risk,
    routes_scan,
)
from app.config import settings
from app.services.detection.engine import get_detection_engine
from app.services.storage.sqlite_repo import SafeSummaryRepository
from app.utils.error_handlers import register_error_handlers
from app.utils.logging_utils import get_logger

logger = get_logger(__name__)

OPENAPI_TAGS = [
    {"name": "health", "description": "Service and local NLP/OCR engine readiness"},
    {"name": "scan", "description": "Document scanning (/api/scan) and real-time text firewall (/api/scan/text)"},
    {"name": "redaction", "description": "Irreversible document redaction (/api/redact)"},
    {"name": "metadata", "description": "Embedded file metadata privacy inspection (/api/metadata)"},
    {"name": "risk", "description": "Explainable 0-100 privacy risk scoring (/api/risk/analyze)"},
    {"name": "dashboard", "description": "Aggregated non-sensitive dashboard telemetry (/api/dashboard/stats)"},
    {"name": "history", "description": "Privacy-safe scan summaries and local settings"},
]


@asynccontextmanager
async def lifespan(_app: FastAPI):
    repo = SafeSummaryRepository()
    await repo.init_db()
    get_detection_engine()
    logger.info("%s backend ready (local-only processing)", settings.app_name)
    yield


app = FastAPI(
    title="PRIVACYX API",
    description="AI Privacy Firewall & Digital Privacy X-Ray local processing API",
    version=settings.app_version,
    debug=settings.debug,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_tags=OPENAPI_TAGS,
    lifespan=lifespan,
)

register_error_handlers(app)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=r"^chrome-extension://[a-z]{32}$",
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition", "X-PrivacyX-Protected", "X-PrivacyX-Output-Name"],
)

app.include_router(routes_health.router)
app.include_router(routes_scan.router)
app.include_router(routes_redact.router)
app.include_router(routes_metadata.router)
app.include_router(routes_risk.router)
app.include_router(routes_dashboard.router)
app.include_router(routes_history.router)
