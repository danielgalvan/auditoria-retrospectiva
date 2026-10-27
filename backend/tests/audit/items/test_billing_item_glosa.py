from types import SimpleNamespace

import oracledb
import pytest

from app.services.audit.items.billing_item_glosa import (
    add_tiss_glosa_to_billing_item,
    gloss_billing_item,
    release_billing_item,
)


class FakeCursor:
    def __init__(self, error=None):
        self.error = error
        self.calls = []
        self.closed = False

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        if self.error:
            raise self.error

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


@pytest.mark.parametrize(
    ("command", "method_name", "suffix", "parameters"),
    [
        (
            add_tiss_glosa_to_billing_item,
            "ADICIONAR_GLOSA_TISS_ITEM",
            "tiss_motive_id",
            [9885, 3153, 13407, 61383, None, 90, 1707, 62, "t3590"],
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
        details.update(tiss_motive_id=1707, group_sequence=62)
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
            group_sequence=62,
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
            group_sequence=None,
            username="t3590",
        )

    assert connection.rollbacks == 1
    assert cursor.closed
