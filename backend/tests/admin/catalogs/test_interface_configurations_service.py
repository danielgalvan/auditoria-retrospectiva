import oracledb
import pytest

from app.services.admin.catalogs import interface_configurations as service


class FakeResultCursor:
    def __init__(self, row=None):
        self.row = row
        self.closed = False

    def fetchone(self):
        return self.row

    def close(self):
        self.closed = True


class FakeVariable:
    def __init__(self, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, row=None, error=None):
        self.result_cursor = FakeResultCursor(row)
        self.error = error
        self.calls = []
        self.closed = False

    def var(self, _type):
        return FakeVariable(self.result_cursor)

    def callproc(self, name, args):
        self.calls.append((name, args))
        if self.error:
            raise self.error

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor
        self.commits = 0
        self.rollbacks = 0

    def cursor(self):
        return self.cursor_instance

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1


@pytest.mark.parametrize(
    ("row", "expected"),
    [
        (("MOSTRAR_VALORES_AUDITORIA", "S"), True),
        (("MOSTRAR_VALORES_AUDITORIA", "N"), False),
    ],
)
def test_get_interface_configurations_maps_the_package_value(row, expected):
    cursor = FakeCursor(row=row)
    connection = FakeConnection(cursor)

    assert service.get_interface_configurations(connection) == {
        "showAuditValues": expected
    }
    assert cursor.calls[0][0] == "INTERFACE_CONFIGURACAO_PCK.OBTER"
    assert cursor.result_cursor.closed is True
    assert cursor.closed is True


def test_get_interface_configurations_defaults_to_visible_when_package_returns_no_row():
    cursor = FakeCursor()

    assert service.get_interface_configurations(FakeConnection(cursor)) == {
        "showAuditValues": True
    }
    assert cursor.result_cursor.closed is True


@pytest.mark.parametrize(("enabled", "stored"), [(True, "S"), (False, "N")])
def test_save_show_audit_values_persists_normalized_user_and_commits(enabled, stored):
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    assert service.save_show_audit_values(connection, enabled, "  t3590 ") == {
        "showAuditValues": enabled
    }
    assert cursor.calls == [
        (
            "INTERFACE_CONFIGURACAO_PCK.SALVAR",
            ["MOSTRAR_VALORES_AUDITORIA", stored, "T3590"],
        )
    ]
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert cursor.closed is True


@pytest.mark.parametrize(
    ("oracle_message", "expected_message"),
    [
        ("ORA-20201: Configuração não permitida.", "Configuração não permitida."),
        ("ORA-20202: Informe S ou N.", "Valor inválido para a configuração."),
        ("ORA-20203: Usuário inválido.", "Usuário de atualização inválido."),
    ],
)
def test_save_translates_configuration_business_errors_and_rolls_back(
    oracle_message, expected_message
):
    cursor = FakeCursor(error=oracledb.DatabaseError(oracle_message))
    connection = FakeConnection(cursor)

    with pytest.raises(ValueError, match=expected_message):
        service.save_show_audit_values(connection, True, "T3590")

    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert cursor.closed is True


def test_save_rolls_back_and_propagates_unexpected_oracle_errors():
    error = oracledb.DatabaseError("ORA-00942: tabela inexistente")
    cursor = FakeCursor(error=error)
    connection = FakeConnection(cursor)

    with pytest.raises(oracledb.DatabaseError):
        service.save_show_audit_values(connection, True, "T3590")

    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert cursor.closed is True


def test_save_rolls_back_and_propagates_unexpected_runtime_errors():
    error = RuntimeError("Falha inesperada")
    cursor = FakeCursor(error=error)
    connection = FakeConnection(cursor)

    with pytest.raises(RuntimeError, match="Falha inesperada"):
        service.save_show_audit_values(connection, True, "T3590")

    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert cursor.closed is True
