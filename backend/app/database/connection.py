import oracledb

from .config import DATABASES


oracledb.init_oracle_client(
    lib_dir=r"C:\oracle\instantclient_23_26"
)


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