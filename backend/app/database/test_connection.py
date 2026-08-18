from app.database.connection import get_connection


# Utilitário manual de diagnóstico; não é um teste coletável pelo pytest.
__test__ = False


def test_connection(connection_name):
    connection = None

    try:
        connection = get_connection(connection_name)

        cursor = connection.cursor()
        cursor.execute("SELECT 1 FROM DUAL")

        result = cursor.fetchone()

        print(f"[OK] {connection_name}")
        print(f"Resultado: {result}")

    except Exception as error:
        print(f"[ERRO] {connection_name}")
        print(error)

    finally:
        if connection:
            connection.close()


if __name__ == "__main__":
    test_connection("OPS")
    test_connection("OPS_Projetos")
