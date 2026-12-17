"""SQLite repository persisting ONLY safe scan summaries (never raw PII or documents)."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import List

import aiosqlite

from app.config import settings
from app.schemas.history import AppSettingsPayload, SafeScanSummary


class SafeSummaryRepository:
    """Async SQLite repository storing aggregate risk counts and UI settings."""

    def __init__(self, db_path: str | None = None) -> None:
        self.db_path = db_path or settings.sqlite_path

    async def init_db(self) -> None:
        async with aiosqlite.connect(self.db_path) as db:
            await db.execute(
                """
                CREATE TABLE IF NOT EXISTS scan_summaries (
                    scan_id TEXT PRIMARY KEY,
                    created_at TEXT NOT NULL,
                    channel TEXT NOT NULL,
                    file_type TEXT NOT NULL,
                    safe_filename TEXT NOT NULL DEFAULT 'Document',
                    risk_score INTEGER NOT NULL,
                    risk_level TEXT NOT NULL,
                    total_findings INTEGER NOT NULL,
                    category_counts_json TEXT NOT NULL,
                    ocr_used INTEGER NOT NULL,
                    metadata_risks INTEGER NOT NULL,
                    qr_count INTEGER NOT NULL,
                    protection_status TEXT NOT NULL DEFAULT 'scanned'
                )
                """
            )
            # Safe migration for existing local DBs
            async with db.execute("PRAGMA table_info(scan_summaries)") as cur:
                cols = {row[1] for row in await cur.fetchall()}
            if "safe_filename" not in cols:
                await db.execute(
                    "ALTER TABLE scan_summaries ADD COLUMN safe_filename TEXT NOT NULL DEFAULT 'Document'"
                )
            if "protection_status" not in cols:
                await db.execute(
                    "ALTER TABLE scan_summaries ADD COLUMN protection_status TEXT NOT NULL DEFAULT 'scanned'"
                )
            await db.execute(
                """
                CREATE TABLE IF NOT EXISTS app_settings (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    default_rsa_bits INTEGER NOT NULL DEFAULT 2048,
                    strip_metadata_by_default INTEGER NOT NULL DEFAULT 1,
                    firewall_realtime_enabled INTEGER NOT NULL DEFAULT 1
                )
                """
            )
            await db.execute(
                """
                INSERT OR IGNORE INTO app_settings (id, default_rsa_bits, strip_metadata_by_default, firewall_realtime_enabled)
                VALUES (1, 2048, 1, 1)
                """
            )
            await db.commit()

    async def _ensure_ready(self) -> None:
        if self.db_path != ":memory:" and not Path(self.db_path).exists():
            await self.init_db()

    async def save_summary(self, summary: SafeScanSummary) -> None:
        await self._ensure_ready()
        async with aiosqlite.connect(self.db_path) as db:
            await db.execute(
                """
                INSERT OR REPLACE INTO scan_summaries (
                    scan_id, created_at, channel, file_type, safe_filename, risk_score, risk_level,
                    total_findings, category_counts_json, ocr_used, metadata_risks, qr_count, protection_status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    summary.scan_id,
                    summary.created_at,
                    summary.channel,
                    summary.file_type,
                    summary.safe_filename,
                    summary.risk_score,
                    summary.risk_level,
                    summary.total_findings,
                    json.dumps(summary.category_counts),
                    1 if summary.ocr_used else 0,
                    summary.metadata_risks,
                    summary.qr_count,
                    summary.protection_status,
                ),
            )
            await db.commit()

    async def mark_protected(self, scan_id: str) -> None:
        async with aiosqlite.connect(self.db_path) as db:
            await db.execute(
                "UPDATE scan_summaries SET protection_status = 'protected' WHERE scan_id = ?",
                (scan_id,),
            )
            await db.commit()

    async def list_summaries(self, limit: int = 30) -> List[SafeScanSummary]:
        await self._ensure_ready()
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute(
                "SELECT * FROM scan_summaries ORDER BY created_at DESC LIMIT ?", (limit,)
            ) as cursor:
                rows = await cursor.fetchall()
        return [
            SafeScanSummary(
                scan_id=r["scan_id"],
                created_at=r["created_at"],
                channel=r["channel"],
                file_type=r["file_type"],
                safe_filename=r["safe_filename"] if "safe_filename" in r.keys() else "Document",
                risk_score=r["risk_score"],
                risk_level=r["risk_level"],
                total_findings=r["total_findings"],
                category_counts=json.loads(r["category_counts_json"]),
                ocr_used=bool(r["ocr_used"]),
                metadata_risks=r["metadata_risks"],
                qr_count=r["qr_count"],
                protection_status=r["protection_status"] if "protection_status" in r.keys() else "scanned",
            )
            for r in rows
        ]

    async def delete_summary(self, scan_id: str) -> bool:
        async with aiosqlite.connect(self.db_path) as db:
            cur = await db.execute("DELETE FROM scan_summaries WHERE scan_id = ?", (scan_id,))
            await db.commit()
            return cur.rowcount > 0

    async def get_settings(self) -> AppSettingsPayload:
        await self._ensure_ready()
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute("SELECT * FROM app_settings WHERE id = 1") as cursor:
                row = await cursor.fetchone()
        if not row:
            return AppSettingsPayload()
        return AppSettingsPayload(
            default_rsa_bits=row["default_rsa_bits"],
            strip_metadata_by_default=bool(row["strip_metadata_by_default"]),
            firewall_realtime_enabled=bool(row["firewall_realtime_enabled"]),
        )

    async def update_settings(self, payload: AppSettingsPayload) -> AppSettingsPayload:
        rsa_bits = 3072 if payload.default_rsa_bits == 3072 else 2048
        async with aiosqlite.connect(self.db_path) as db:
            await db.execute(
                """
                UPDATE app_settings
                SET default_rsa_bits = ?, strip_metadata_by_default = ?, firewall_realtime_enabled = ?
                WHERE id = 1
                """,
                (
                    rsa_bits,
                    1 if payload.strip_metadata_by_default else 0,
                    1 if payload.firewall_realtime_enabled else 0,
                ),
            )
            await db.commit()
        return AppSettingsPayload(
            default_rsa_bits=rsa_bits,
            strip_metadata_by_default=payload.strip_metadata_by_default,
            firewall_realtime_enabled=payload.firewall_realtime_enabled,
        )


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()
