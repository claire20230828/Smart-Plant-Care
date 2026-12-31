"""Apply Alembic migrations when the API starts.

Databases created before Alembic was introduced already have a plants table
and no alembic_version row. Those are stamped at revision 001, then upgraded.
"""

import sys
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect

from app.database import DATABASE_URL, engine


def apply_migrations() -> None:
    backend_dir = Path(__file__).resolve().parents[1]
    backend_path = str(backend_dir)
    if backend_path not in sys.path:
        sys.path.insert(0, backend_path)

    cfg = Config(str(backend_dir / "alembic.ini"))
    cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    cfg.set_main_option("sqlalchemy.url", DATABASE_URL)

    tables = set(inspect(engine).get_table_names())
    if "plants" in tables and "alembic_version" not in tables:
        command.stamp(cfg, "001")
    command.upgrade(cfg, "head")
