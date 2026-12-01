import os
from pathlib import Path
from threading import Lock

import oracledb

try:
    from .config import DATABASES as ALL_DATABASES
except ModuleNotFoundError as error:
    if error.name != f"{__package__}.config":
        raise
    from .config_template import DATABASES as ALL_DATABASES

from .profiles import select_profile_databases

DATABASES = select_profile_databases(ALL_DATABASES)

_instant_client_path_win = Path(r"C:\oracle\instantclient_23_26")
_instant_client_path_linux = Path("/opt/oracle/instantclient_23_7")
_connection_pools: dict[str, oracledb.ConnectionPool] = {}
_pool_lock = Lock()

if os.name == "nt" and _instant_client_path_win.is_dir():
    oracledb.init_oracle_client(lib_dir=str(_instant_client_path_win))
elif os.name != "nt" and _instant_client_path_linux.is_dir():
    oracledb.init_oracle_client(lib_dir=str(_instant_client_path_linux))


def _pool_size(name: str, default: int) -> int:
    """Obtém um limite de pool sem permitir valores inválidos."""
    try:
        return max(1, int(os.getenv(name, str(default))))
    except ValueError:
        return default


def _get_pool(connection_name: str) -> oracledb.ConnectionPool:
    database = DATABASES.get(connection_name)
    if database is None:
        raise ValueError(f"Conexão de banco inválida: {connection_name}")
    if any(not database.get(key) for key in ("host", "service", "user", "password")):
        raise RuntimeError(
            f"A conexão Oracle '{connection_name}' não está configurada. "
            "Copie config_template.py para config.py e preencha os dados locais."
        )

    with _pool_lock:
        pool = _connection_pools.get(connection_name)
        if pool is None:
            pool = oracledb.create_pool(
                user=database["user"],
                password=database["password"],
                host=database["host"],
                port=database["port"],
                service_name=database["service"],
                min=_pool_size("ORACLE_POOL_MIN", 1),
                max=_pool_size("ORACLE_POOL_MAX", 10),
                increment=_pool_size("ORACLE_POOL_INCREMENT", 1),
                getmode=oracledb.POOL_GETMODE_WAIT,
                timeout=_pool_size("ORACLE_POOL_TIMEOUT_SECONDS", 60),
                ping_interval=_pool_size("ORACLE_POOL_PING_INTERVAL_SECONDS", 60),
            )
            _connection_pools[connection_name] = pool
        return pool


def get_connection(connection_name: str):
    """Obtém uma conexão do pool configurado para o datasource informado."""
    return _get_pool(connection_name).acquire()


def close_connection_pools() -> None:
    """Fecha os pools do processo durante o desligamento da aplicação."""
    with _pool_lock:
        pools = list(_connection_pools.values())
        _connection_pools.clear()

    for pool in pools:
        pool.close(force=True)
