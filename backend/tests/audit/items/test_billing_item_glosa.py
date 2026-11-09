from types import SimpleNamespace

import oracledb
import pytest

from app.services.audit.items.billing_item_glosa import (
    add_tiss_glosa_to_billing_item,
    execute_billing_item_batch_decision,
    gloss_billing_item,
    release_billing_item,
    revert_honoraria_participant_glosa,
)


class FakeOutputVar:
    def __init__(self, value=None):
        self.value = value

    def setvalue(self, _position, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, error=None, output_transaction_id=None):
        self.error = error
        self.output_transaction_id = output_transaction_id
        self.calls = []
        self.closed = False
        self.output_var = None

    def var(self, _type):
        self.output_var = FakeOutputVar()
        return self.output_var

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        if self.error:
            raise self.error
        if self.output_var is not None:
            self.output_var.setvalue(0, self.output_transaction_id)

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor
        self.commits = 0
        self.rollbacks = 0

    def cursor(self):
        return self.fake_cursor

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1


def participant_reversal(connection):
    return revert_honoraria_participant_glosa(
        connection,
        audit_number=3702,
        transaction_id=895,
        account_number=5546,
        procedure_account_id=36975,
        procedure_participant_id=7652,
        work_item_id=10,
        motive_id=38,
        notes="Revisado",
        establishment=1,
        group_sequence=62,
        username="t3590",
    )


@pytest.mark.parametrize(
    ("command", "method_name", "suffix", "parameters"),
    [
        (
            add_tiss_glosa_to_billing_item,
            "ADICIONAR_GLOSA_TISS_ITEM",
            "tiss_motive_id",
            [9885, 3153, 13407, 61383, None, 90, 1707, 1, "t3590"],
        ),
        (
            gloss_billing_item,
            "GLOSAR_ITEM",
            "discounted_quantity",
            [9885, 3153, 13407, 61383, None, 90, 1602, 2.5, "Revisado", 1, 62, "t3590"],
        ),
        (
            release_billing_item,
            "LIBERAR_ITEM",
            "released_quantity",
            [9885, 3153, 13407, 61383, None, 90, 2001, 1.5, "Liberado", 1, 62, "t3590"],
        ),
    ],
)
def test_item_commands_call_package_and_commit(
    command, method_name, suffix, parameters
):
    cursor = FakeCursor()
    connection = FakeConnection(cursor)
    details = {
        "audit_number": 9885,
        "transaction_id": 3153,
        "account_number": 13407,
        "procedure_account_id": 61383,
        "material_account_id": None,
        "procedure_participant_id": 90,
        "username": "t3590",
    }
    if command is add_tiss_glosa_to_billing_item:
        details.update(tiss_motive_id=1707, establishment=1)
    elif command is gloss_billing_item:
        details.update(
            motive_id=1602,
            discounted_quantity=2.5,
            notes="Revisado",
            establishment=1,
            group_sequence=62,
        )
    else:
        details.update(
            motive_id=2001,
            released_quantity=1.5,
            notes="Liberado",
            establishment=1,
            group_sequence=62,
        )

    command(connection, **details)

    assert cursor.calls == [
        (f"INTERFACE_AUDITORIA_GLOSAS_PCK.{method_name}", parameters)
    ]
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert cursor.closed


@pytest.mark.parametrize(
    ("oracle_code", "expected"),
    [
        ("ORA-20020", "O contexto do item é inválido."),
        ("ORA-20021", "O item não pertence à análise carregada."),
        ("ORA-20022", "O item não possui quantidade apresentada."),
        ("ORA-20023", "A quantidade liberada deve estar entre zero"),
        ("ORA-20025", "Este motivo TISS já está ativo para o item."),
        ("ORA-20026", "Configure o motivo padrão"),
        ("ORA-20027", "O motivo TISS não está habilitado para uso."),
        ("ORA-20999", "O Tasy não concluiu a decisão do item."),
    ],
)
def test_item_command_translates_oracle_errors_and_rolls_back(oracle_code, expected):
    cursor = FakeCursor(
        error=oracledb.DatabaseError(SimpleNamespace(message=oracle_code))
    )
    connection = FakeConnection(cursor)

    with pytest.raises(ValueError, match=expected):
        add_tiss_glosa_to_billing_item(
            connection,
            audit_number=9885,
            transaction_id=3153,
            account_number=13407,
            procedure_account_id=61383,
            material_account_id=None,
            procedure_participant_id=None,
            tiss_motive_id=1707,
            establishment=1,
            username="t3590",
        )

    assert connection.rollbacks == 1
    assert connection.commits == 0
    assert cursor.closed


def test_item_command_rolls_back_and_propagates_unexpected_runtime_error():
    cursor = FakeCursor(error=RuntimeError("Falha de conexão"))
    connection = FakeConnection(cursor)

    with pytest.raises(RuntimeError, match="Falha de conexão"):
        add_tiss_glosa_to_billing_item(
            connection,
            audit_number=9885,
            transaction_id=3153,
            account_number=13407,
            procedure_account_id=61383,
            material_account_id=None,
            procedure_participant_id=None,
            tiss_motive_id=1707,
            establishment=1,
            username="t3590",
        )

    assert connection.rollbacks == 1
    assert cursor.closed


def test_revert_participant_glosa_calls_package_and_returns_updated_transaction():
    cursor = FakeCursor(output_transaction_id=896)
    connection = FakeConnection(cursor)

    result = participant_reversal(connection)

    procedure, parameters = cursor.calls[0]
    assert procedure == "INTERFACE_AUDITORIA_GLOSAS_PCK.REVERTER_GLOSA_PARTICIPANTE"
    assert parameters[0] == 3702
    assert parameters[1] is cursor.output_var
    assert parameters[2:] == [5546, 36975, 7652, 10, 38, "Revisado", 1, 62, "t3590"]
    assert result == 896
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert cursor.closed


def test_revert_participant_glosa_defaults_to_existing_transaction_when_output_empty():
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    assert participant_reversal(connection) == 895
    assert connection.commits == 1
    assert cursor.closed


@pytest.mark.parametrize(
    ("oracle_message", "expected"),
    [
        ("ORA-20029: parent fully glossed", "O procedimento está glosado integralmente"),
        ("ORA-20999: unexpected", "O Tasy não concluiu a reversão da glosa do participante"),
    ],
)
def test_revert_participant_glosa_translates_oracle_errors_and_rolls_back(
    oracle_message, expected
):
    cursor = FakeCursor(
        error=oracledb.DatabaseError(SimpleNamespace(message=oracle_message))
    )
    connection = FakeConnection(cursor)

    with pytest.raises(ValueError, match=expected):
        participant_reversal(connection)

    assert connection.rollbacks == 1
    assert connection.commits == 0
    assert cursor.closed


def test_revert_participant_glosa_rolls_back_and_propagates_non_oracle_errors():
    cursor = FakeCursor(error=RuntimeError("Falha local"))
    connection = FakeConnection(cursor)

    with pytest.raises(RuntimeError, match="Falha local"):
        participant_reversal(connection)

    assert connection.rollbacks == 1
    assert connection.commits == 0
    assert cursor.closed


def test_execute_batch_decision_passes_business_context_to_oracle_and_commits():
    cursor = FakeCursor(output_transaction_id=896)
    connection = FakeConnection(cursor)

    result = execute_billing_item_batch_decision(
        connection,
        operation="release",
        audit_number=3702,
        transaction_id=895,
        account_number=5546,
        procedure_account_id=36975,
        material_account_id=None,
        procedure_participant_id=7652,
        work_item_id=10,
        motive_id=38,
        billed_quantity=3,
        discounted_quantity=None,
        released_quantity=2,
        notes="Revisado",
        tiss_motive_id=1707,
        establishment=1,
        group_sequence=62,
        username="t3590",
    )

    procedure, parameters = cursor.calls[0]
    assert procedure == (
        "INTERFACE_AUDITORIA_GLOSAS_PCK.EXECUTAR_DECISAO_LOTE_ITEM"
    )
    assert parameters[0:2] == ["release", 3702]
    assert parameters[2] is cursor.output_var
    assert parameters[2].getvalue() == 896
    assert parameters[3:] == [
        5546,
        36975,
        None,
        7652,
        10,
        38,
        3,
        None,
        2,
        "Revisado",
        1707,
        1,
        62,
        "t3590",
    ]
    assert result == 896
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert cursor.closed


@pytest.mark.parametrize(
    ("oracle_message", "expected"),
    [
        (
            "ORA-20033: pending quantity missing",
            "O item não possui quantidade pendente para glosar.",
        ),
        (
            "ORA-20999: TASY.PLS_GUIA_PLANO_UPDATE at line 23",
            "O Tasy não concluiu a decisão do item.",
        ),
    ],
)
def test_execute_batch_decision_translates_oracle_errors_and_rolls_back(
    oracle_message, expected
):
    cursor = FakeCursor(
        error=oracledb.DatabaseError(SimpleNamespace(message=oracle_message))
    )
    connection = FakeConnection(cursor)

    with pytest.raises(ValueError, match=expected):
        execute_billing_item_batch_decision(
            connection,
            operation="gloss",
            audit_number=3702,
            transaction_id=895,
            account_number=5546,
            procedure_account_id=36975,
            material_account_id=None,
            procedure_participant_id=None,
            work_item_id=None,
            motive_id=38,
            billed_quantity=1,
            discounted_quantity=1,
            released_quantity=None,
            notes="",
            tiss_motive_id=1707,
            establishment=1,
            group_sequence=62,
            username="t3590",
        )

    assert connection.rollbacks == 1
    assert connection.commits == 0
    assert cursor.closed
