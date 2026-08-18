import os
from pathlib import Path

import oracledb

from .config import DATABASES


_instant_client_path = Path(r"C:\oracle\instantclient_23_26")

if os.name == "nt" and _instant_client_path.is_dir():
    oracledb.init_oracle_client(lib_dir=str(_instant_client_path))


def get_connection(connection_name: str):
    database = DATABASES.get(connection_name)

    if database is None:
        raise ValueError(
            f"Conexão de banco inválida: {connection_name}"
        )

    connection = oracledb.connect(
        user=database["user"],
        password=database["password"],
        host=database["host"],
        port=database["port"],
        service_name=database["service"],
    )

    return connection
