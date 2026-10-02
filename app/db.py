import json
import sqlite3
from datetime import UTC, datetime
from pathlib import Path
from typing import Any


class Database:
    def __init__(self, path: str) -> None:
        self.path = Path(path)

    def initialize(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as connection:
            connection.execute(
                "CREATE TABLE IF NOT EXISTS records (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, created TEXT, payload TEXT)"
            )

    def create(self, kind: str, payload: dict[str, Any]) -> dict[str, Any]:
        created = datetime.now(UTC).isoformat()
        with self._connect() as connection:
            cursor = connection.execute(
                "INSERT INTO records (kind, created, payload) VALUES (?, ?, ?)",
                (kind, created, json.dumps(payload, separators=(",", ":"))),
            )
        return {"id": cursor.lastrowid, "kind": kind, "created": created, **payload}

    def list(self, kind: str, limit: int = 100) -> list[dict[str, Any]]:
        with self._connect() as connection:
            rows = connection.execute(
                "SELECT id, kind, created, payload FROM records WHERE kind = ? ORDER BY id DESC LIMIT ?", (kind, limit)
            ).fetchall()
        return [{"id": row[0], "kind": row[1], "created": row[2], **json.loads(row[3])} for row in rows]

    def get(self, kind: str, record_id: int) -> dict[str, Any] | None:
        with self._connect() as connection:
            row = connection.execute(
                "SELECT id, kind, created, payload FROM records WHERE kind = ? AND id = ?", (kind, record_id)
            ).fetchone()
        return None if row is None else {"id": row[0], "kind": row[1], "created": row[2], **json.loads(row[3])}

    def update(self, kind: str, record_id: int, payload: dict[str, Any]) -> dict[str, Any] | None:
        with self._connect() as connection:
            cursor = connection.execute(
                "UPDATE records SET payload = ? WHERE kind = ? AND id = ?", (json.dumps(payload, separators=(",", ":")), kind, record_id)
            )
        return self.get(kind, record_id) if cursor.rowcount else None

    def _connect(self) -> sqlite3.Connection:
        return sqlite3.connect(self.path)
