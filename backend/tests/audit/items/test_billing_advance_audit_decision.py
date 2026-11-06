import json
from decimal import Decimal

import oracledb
import pytest

from app.services.audit.items.billing_advance_audit_decision import (
    save_billing_advance_audit_decision,
)


class FakeVariable:
    def __init__(self):
        self.value = None

    def setvalue(self, _position, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, error=None):
        self.error = error
        self.variables = []
        self.call = None
        self.closed = False

    def var(self, data_type):
        variable = FakeVariable()
        variable.data_type = data_type
        self.variables.append(variable)
        return variable

    def callproc(self, name, parameters):
        self.call = (name, parameters)
        if self.error:
            raise self.error

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor
        self.rollback_count = 0

    def cursor(self):
        return self.fake_cursor

    def rollback(self):
        self.rollback_count += 1


def save_decision(connection):
    save_billing_advance_audit_decision(
        connection,
        analysis_number=3702,
        account_number=5546,
        procedure_account_id=62442,
        material_account_id=None,
        source_analysis_number=3701,
        guide_sequence=291,
        guide_item_sequence=45,
        item_type="PROCEDIMENTO",
        authorized_quantity=Decimal("2.5"),
        notes="Autorizado parcialmente",
        glosa_sequences=[101, 102],
        username="t3590",
    )


def test_saves_a_billing_decision_to_the_interface_package():
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    save_decision(connection)

    procedure, parameters = cursor.call
    assert procedure == "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.SALVAR_DECISAO_COBRANCA"
    assert parameters[:10] == [
        3702,
        5546,
        62442,
        None,
        3701,
        291,
        45,
        "PROCEDIMENTO",
        Decimal("2.5"),
        "Autorizado parcialmente",
    ]
    assert cursor.variables[0].data_type == oracledb.DB_TYPE_CLOB
    assert json.loads(parameters[10].getvalue()) == [101, 102]
    assert parameters[11] == "t3590"
    assert connection.rollback_count == 0
    assert cursor.closed is True


@pytest.mark.parametrize(
    ("oracle_code", "message"),
    [
        ("ORA-20980", "não corresponde à autorização antecipada"),
        ("ORA-20981", "entre zero e a quantidade faturada"),
        ("ORA-20982", "Informe a justificativa"),
        ("ORA-20983", "não está finalizada"),
        ("ORA-20984", "glosas TISS"),
        ("ORA-20985", "decisão de autorização incompatível"),
    ],
)
def test_translates_billing_decision_package_errors_and_rolls_back(
    oracle_code, message
):
    cursor = FakeCursor(error=oracledb.DatabaseError(f"{oracle_code}: erro Oracle"))
    connection = FakeConnection(cursor)

    with pytest.raises(ValueError, match=message):
        save_decision(connection)

    assert connection.rollback_count == 1
    assert cursor.closed is True


def test_rolls_back_and_propagates_unknown_oracle_errors():
    error = oracledb.DatabaseError("ORA-00942: tabela não encontrada")
    connection = FakeConnection(FakeCursor(error=error))

    with pytest.raises(oracledb.DatabaseError, match="ORA-00942") as captured:
        save_decision(connection)

    assert captured.value is error
    assert connection.rollback_count == 1
    assert connection.fake_cursor.closed is True


def test_rolls_back_on_unexpected_errors_and_always_closes_cursor():
    error = RuntimeError("falha inesperada")
    connection = FakeConnection(FakeCursor(error=error))

    with pytest.raises(RuntimeError, match="falha inesperada"):
        save_decision(connection)

    assert connection.rollback_count == 1
    assert connection.fake_cursor.closed is True
