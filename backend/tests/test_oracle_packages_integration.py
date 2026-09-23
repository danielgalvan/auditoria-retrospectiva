"""Smoke tests reais das packages Oracle.

Executar somente com RUN_ORACLE_INTEGRATION=1 e uma conta de teste autorizada.
As operações de gravação são sempre revertidas com ROLLBACK.
"""

import json
import os

import oracledb
import pytest

from app.database.connection import get_connection
from app.services.audit_search_executor import execute_audit_search
from app.services.user_connection import get_user_connection

RUN = os.getenv("RUN_ORACLE_INTEGRATION") == "1"
pytestmark = pytest.mark.skipif(not RUN, reason="RUN_ORACLE_INTEGRATION=1 não definido")


def _number(name: str) -> int:
    value = os.getenv(name)
    if not value:
        pytest.skip(f"{name} não definido")
    return int(value)


def _user_session() -> dict[str, object]:
    """Retorna o contexto mínimo usado pelas conexões da API."""
    return {
        "username": os.getenv("ORACLE_TEST_USER", "t3590"),
        "establishment": _number("ORACLE_TEST_ESTABLISHMENT"),
    }


def test_audit_search_uses_the_initialized_tasy_context():
    """A pesquisa nativa deve rodar com o contexto WHEB da sessão da API."""
    session = _user_session()
    connection = get_user_connection(
        os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"),
        session,
    )
    try:
        audit = _number("ORACLE_TEST_AUDIT")
        username = str(session["username"])
        establishment = int(session["establishment"])
        transaction, rows, _ = execute_audit_search(
            connection,
            {"nr_seq_analise": audit, "date_filter": "0"},
            username,
            establishment,
        )

        assert transaction > 0
        assert any(row["nrSeqAnalise"] == audit for row in rows)

        # A mesma massa valida o novo filtro por número da carteirinha quando
        # a conta configurada possui uma carteira vinculada.
        cursor = connection.cursor()
        try:
            cursor.execute(
                """
                SELECT MAX(carteira.cd_usuario_plano)
                  FROM pls_conta conta
                  JOIN pls_segurado_carteira carteira
                    ON carteira.nr_seq_segurado = conta.nr_seq_segurado
                 WHERE conta.nr_sequencia = :account
                """,
                account=_number("ORACLE_TEST_ACCOUNT"),
            )
            card_number = cursor.fetchone()[0]
        finally:
            cursor.close()
        if card_number:
            _, card_rows, _ = execute_audit_search(
                connection,
                {
                    "nr_seq_analise": audit,
                    "beneficiary_code": card_number,
                    "date_filter": "0",
                },
                username,
                establishment,
            )
            assert card_rows
            assert all(row["cardNumber"] == card_number for row in card_rows)
    finally:
        connection.close()


def test_interchange_package_reads_a_real_report_context():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_INTERCAMBIO_PCK.OBTER_CABECALHO",
            [_number("ORACLE_TEST_AUDIT"), _number("ORACLE_TEST_ACCOUNT"), result],
        )
        source = result.getvalue()
        assert source.description
        source.close()
        cursor.close()
    finally:
        connection.close()


def test_interchange_package_save_round_trip_is_real_and_rollback_safe():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        report_id = cursor.var(oracledb.NUMBER)
        payload = {
            "nr_seq_conta": _number("ORACLE_TEST_ACCOUNT"),
            "ie_conta_parcial": False,
            "nm_beneficiario": "",
            "nr_requisicao": "",
            "cd_beneficiario": "",
            "ds_idade": "",
            "dt_periodo_inicio": None,
            "dt_periodo_fim": None,
            "dt_internacao": None,
            "dt_alta": None,
            "procedures": [],
            "details": {},
        }
        cursor.callproc(
            "INTERFACE_INTERCAMBIO_PCK.SALVAR_RELATORIO",
            [
                _number("ORACLE_TEST_AUDIT"),
                json.dumps(payload),
                os.getenv("ORACLE_TEST_USER", "t3590"),
                report_id,
            ],
        )
        assert report_id.getvalue() is not None
        connection.rollback()
        cursor.close()
    finally:
        connection.close()


def test_billing_items_package_cursors_are_real():
    """Valida os cursores reais da package de itens faturados."""
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        audit = _number("ORACLE_TEST_AUDIT")
        transaction = _number("ORACLE_TEST_TRANSACTION")
        for procedure in ("OBTER_CABECALHO", "OBTER_ITENS", "OBTER_CONTA_GERAL"):
            result = cursor.var(oracledb.CURSOR)
            cursor.callproc(
                f"INTERFACE_AUDITORIA_ITENS_PCK.{procedure}",
                [audit, transaction, result],
            )
            source = result.getvalue()
            assert source.description, procedure
            source.close()
        cursor.close()
    finally:
        connection.close()


def test_billing_items_package_activation_is_real_and_rollback_safe():
    """Exercita a ativação somente quando explicitamente habilitada."""
    if os.getenv("RUN_ORACLE_ITEM_ACTIVATION") != "1":
        pytest.skip("RUN_ORACLE_ITEM_ACTIVATION=1 não definido")
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        transaction = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_ITENS_PCK.ATIVAR",
            [
                _number("ORACLE_TEST_AUDIT"),
                os.getenv("ORACLE_TEST_USER", "t3590"),
                transaction,
            ],
        )
        assert transaction.getvalue() is not None
        connection.rollback()
        cursor.close()
    finally:
        connection.close()


def test_cid_package_saves_reads_and_deletes_positions_rollback_safe():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        audit = _number("ORACLE_TEST_AUDIT")
        cleared = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc("INTERFACE_AUDITORIA_CID_PCK.EXCLUIR", [audit, cleared])
        assert cleared.getvalue() == "OK"

        result = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.SALVAR_POSICAO",
            [audit, 1, "M17", os.getenv("ORACLE_TEST_USER", "t3590"), result],
        )
        assert result.getvalue() == "M17"

        result = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.SALVAR_POSICAO",
            [audit, 2, "Z479", os.getenv("ORACLE_TEST_USER", "t3590"), result],
        )
        assert result.getvalue() == "Z479"

        result = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.SALVAR_POSICAO",
            [audit, 3, "M16", os.getenv("ORACLE_TEST_USER", "t3590"), result],
        )
        assert result.getvalue() == "M16"

        ref_cursor = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.OBTER_AUDITADOS", [audit, ref_cursor]
        )
        rows_cursor = ref_cursor.getvalue()
        try:
            rows = rows_cursor.fetchall()
        finally:
            rows_cursor.close()
        assert [(int(position), code) for position, code, _ in rows] == [
            (1, "M17"),
            (2, "Z479"),
            (3, "M16"),
        ]

        refused_delete = cursor.var(oracledb.DB_TYPE_VARCHAR)
        with pytest.raises(oracledb.DatabaseError) as error:
            cursor.callproc(
                "INTERFACE_AUDITORIA_CID_PCK.EXCLUIR_POSICAO",
                [audit, 1, refused_delete],
            )
        assert error.value.args[0].code == 20002

        deleted_position = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.EXCLUIR_POSICAO",
            [audit, 2, deleted_position],
        )
        assert deleted_position.getvalue() == "OK"

        ref_cursor = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.OBTER_AUDITADOS", [audit, ref_cursor]
        )
        rows_cursor = ref_cursor.getvalue()
        try:
            remaining_rows = rows_cursor.fetchall()
        finally:
            rows_cursor.close()
        assert [(int(position), code) for position, code, _ in remaining_rows] == [
            (1, "M17"),
            (2, "M16"),
        ]

        deleted_position = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.EXCLUIR_POSICAO",
            [audit, 1, deleted_position],
        )
        assert deleted_position.getvalue() == "OK"

        ref_cursor = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.OBTER_AUDITADOS", [audit, ref_cursor]
        )
        rows_cursor = ref_cursor.getvalue()
        try:
            final_rows = rows_cursor.fetchall()
        finally:
            rows_cursor.close()
        assert [(int(position), code) for position, code, _ in final_rows] == [
            (1, "M16")
        ]

        deleted = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc("INTERFACE_AUDITORIA_CID_PCK.EXCLUIR", [audit, deleted])
        assert deleted.getvalue() == "OK"
        connection.rollback()
        cursor.close()
    finally:
        connection.close()


def test_operator_message_delete_handles_dependent_transmissions():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        sequence = cursor.var(oracledb.NUMBER)
        payload = json.dumps(
            {
                "account_number": _number("ORACLE_TEST_ACCOUNT"),
                "message": "teste de integração",
            }
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.CRIAR",
            [
                payload,
                os.getenv("ORACLE_TEST_USER", "t3590"),
                _number("ORACLE_TEST_ESTABLISHMENT"),
                sequence,
            ],
        )
        assert sequence.getvalue() is not None
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.EXCLUIR",
            [sequence.getvalue()],
        )
        connection.rollback()
        cursor.close()
    finally:
        connection.close()


def test_visibility_package_returns_editability_cursor():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_VISIBILIDADE_PCK.OBTER_EDITABILIDADE",
            [
                _number("ORACLE_TEST_AUDIT"),
                os.getenv("ORACLE_TEST_USER", "t3590"),
                "",
                result,
            ],
        )
        source = result.getvalue()
        assert source.description
        assert source.fetchone() is not None
        source.close()
        cursor.close()
    finally:
        connection.close()


def test_observations_package_create_update_delete_is_rollback_safe():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        sequence = cursor.var(oracledb.NUMBER)
        audit = _number("ORACLE_TEST_AUDIT")
        cursor.callproc(
            "INTERFACE_AUDITORIA_OBSERVACOES_PCK.CRIAR_AUDITORIA",
            [
                audit,
                "teste integração",
                os.getenv("ORACLE_TEST_USER", "t3590"),
                sequence,
            ],
        )
        assert sequence.getvalue() is not None
        cursor.callproc(
            "INTERFACE_AUDITORIA_OBSERVACOES_PCK.ALTERAR_AUDITORIA",
            [
                audit,
                sequence.getvalue(),
                "teste integração atualizado",
                os.getenv("ORACLE_TEST_USER", "t3590"),
            ],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_OBSERVACOES_PCK.EXCLUIR_AUDITORIA",
            [audit, sequence.getvalue()],
        )
        connection.rollback()
        cursor.close()
    finally:
        connection.close()


def test_internal_messages_package_create_obtain_delete_is_rollback_safe():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        sequence = cursor.var(oracledb.NUMBER)
        audit = _number("ORACLE_TEST_AUDIT")
        account = _number("ORACLE_TEST_ACCOUNT")
        user = os.getenv("ORACLE_TEST_USER", "t3590")
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [audit, account, "teste integração", user, sequence],
        )
        assert sequence.getvalue() is not None
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
            [audit, account, user, result],
        )
        source = result.getvalue()
        assert source.description
        source.close()
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.EXCLUIR",
            [audit, sequence.getvalue(), user],
        )
        connection.rollback()
        cursor.close()
    finally:
        connection.close()
