"""Centralized FastAPI error handling that never leaks internal paths or sensitive data."""

from __future__ import annotations

import re
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.utils.logging_utils import get_logger, sanitize_log_text

logger = get_logger(__name__)

_PATH_LIKE_RE = re.compile(r"(?:[A-Za-z]:\\|/(?:Users|home|var|tmp|opt|etc|app)/)[^\s\"']+")


def _scrub_error_text(text: str) -> str:
    cleaned = sanitize_log_text(text)
    return _PATH_LIKE_RE.sub("[internal-path]", cleaned)


class PrivacyXError(Exception):
    """Application-level structured exception."""

    def __init__(self, status_code: int, code: str, message: str) -> None:
        self.status_code = status_code
        self.code = code
        self.message = _scrub_error_text(message)
        super().__init__(self.message)


def register_error_handlers(app: FastAPI) -> None:
    """Attach centralized exception handlers to the FastAPI app."""

    @app.exception_handler(PrivacyXError)
    async def privacyx_error_handler(_request: Request, exc: PrivacyXError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "detail": exc.message,
                "error": {
                    "code": exc.code,
                    "message": exc.message,
                    "status": exc.status_code,
                },
            },
        )

    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
        msg = _scrub_error_text(str(exc.detail or "Request failed."))
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "detail": msg,
                "error": {
                    "code": f"HTTP_{exc.status_code}",
                    "message": msg,
                    "status": exc.status_code,
                },
            },
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
        safe_fields = [
            ".".join(str(loc) for loc in err.get("loc", []))
            for err in exc.errors()[:5]
        ]
        msg = f"Invalid request parameters: {', '.join(safe_fields) or 'validation failed'}."
        return JSONResponse(
            status_code=422,
            content={
                "detail": msg,
                "error": {
                    "code": "VALIDATION_ERROR",
                    "message": msg,
                    "status": 422,
                },
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
        logger.error("Unhandled backend error (%s)", type(exc).__name__)
        msg = "An internal processing error occurred."
        return JSONResponse(
            status_code=500,
            content={
                "detail": msg,
                "error": {
                    "code": "INTERNAL_ERROR",
                    "message": msg,
                    "status": 500,
                },
            },
        )
