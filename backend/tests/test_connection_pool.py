import subprocess
import sys
from pathlib import Path

import pytest

from app.database import connection as connection_module


class FakePool:
    def __init__(self):
        self.acquired = 0
        self.closed = []

    def acquire(self):
        self.acquired += 1
        return f"connection-{self.acquired}"

    def close(self, force):
        self.closed.append(force)


def test_get_connection_reuses_the_pool_for_the_same_datasource(monkeypatch):
    pool = FakePool()
    created = []
    connection_module.close_connection_pools()
    monkeypatch.setattr(
        connection_module,
        "DATABASES",
        {
            "OPS_Projetos": {
                "host": "oracle.example",
                "port": 1521,
                "service": "tasy",
                "user": "test-user",
                "password": "test-password",
            }
        },
    )
    monkeypatch.setattr(
        connection_module.oracledb,
        "create_pool",
        lambda **kwargs: created.append(kwargs) or pool,
    )

    first = connection_module.get_connection("OPS_Projetos")
    second = connection_module.get_connection("OPS_Projetos")

    assert (first, second) == ("connection-1", "connection-2")
    assert len(created) == 1
    assert created[0]["min"] == 1
    assert created[0]["max"] == 10


def test_close_connection_pools_closes_every_created_pool(monkeypatch):
    pool = FakePool()
    connection_module.close_connection_pools()
    monkeypatch.setattr(
        connection_module,
        "DATABASES",
        {
            "OPS": {
                "host": "oracle.example",
                "port": 1521,
                "service": "tasy",
                "user": "test-user",
                "password": "test-password",
            }
        },
    )
    monkeypatch.setattr(connection_module.oracledb, "create_pool", lambda **_: pool)
    connection_module.get_connection("OPS")

    connection_module.close_connection_pools()

    assert pool.closed == [True]


def test_get_connection_explains_when_local_datasource_is_not_configured(monkeypatch):
    connection_module.close_connection_pools()
    monkeypatch.setattr(
        connection_module,
        "DATABASES",
        {"OPS_Projetos": {"host": "", "service": "", "user": "", "password": ""}},
    )
    with pytest.raises(RuntimeError, match="Copie config_template.py para config.py"):
        connection_module.get_connection("OPS_Projetos")


def test_database_module_loads_safe_template_when_local_config_is_missing():
    script = (
        'import sys; sys.modules["app.database.config"] = None; '
        'from app.database.connection import DATABASES; '
        'assert sorted(DATABASES) == ["OPS", "OPS_Projetos"]; '
        'assert all(not database["password"] for database in DATABASES.values()); '
        'print("safe-template-loaded")'
    )
    result = subprocess.run(
        [sys.executable, "-c", script],
        cwd=Path(__file__).resolve().parents[1],
        check=True,
        capture_output=True,
        text=True,
    )

    assert result.stdout.strip() == "safe-template-loaded"
