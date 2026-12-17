"""Application configuration for PRIVACYX backend."""

from __future__ import annotations

import os
import shutil
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings loaded from environment or defaults."""

    app_name: str = "PRIVACYX"
    app_version: str = "1.0.0"
    environment: str = "production"
    debug: bool = False
    max_upload_mb: int = 25
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    sqlite_path: str = "./privacyx_summaries.db"
    spacy_model: str = "en_core_web_sm"
    tesseract_cmd: str = ""

    model_config = SettingsConfigDict(
        env_prefix="PRIVACYX_",
        env_file=".env",
        extra="ignore",
    )

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def cors_origins(self) -> List[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    def resolve_tesseract_cmd(self) -> str | None:
        """Locate the Tesseract executable across explicit config, PATH, and standard Windows paths."""
        if self.tesseract_cmd and Path(self.tesseract_cmd).is_file():
            return self.tesseract_cmd
        on_path = shutil.which("tesseract")
        if on_path:
            return on_path
        candidates = [
            r"C:\Program Files\Tesseract-OCR\tesseract.exe",
            r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
            os.path.expandvars(r"%LOCALAPPDATA%\Programs\Tesseract-OCR\tesseract.exe"),
        ]
        for candidate in candidates:
            if candidate and Path(candidate).is_file():
                return candidate
        return None


settings = Settings()
