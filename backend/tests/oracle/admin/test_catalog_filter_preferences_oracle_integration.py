"""Testes reais da package, com gravações revertidas ao final."""

import json
import os
import uuid

import oracledb
import pytest

from app.database.connection import get_connection

PACKAGE = "INTERFACE_PREFERENCIA_FILTRO_CADASTRO_PCK"


def _connection():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    connection.autocommit = False
    return connection


def _read(connection, username, context, classification=None):
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            f"{PACKAGE}.OBTER",
            [username, context, classification, output],
        )
        result_cursor = output.getvalue()
        row = result_cursor.fetchone()
        if row is None:
            return None

        document = row[4].read() if hasattr(row[4], "read") else row[4]
        if isinstance(document, bytes):
            document = document.decode("utf-8")
        return {
            "sequence": int(row[0]),
            "username": str(row[1]).strip(),
            "context": str(row[2]).strip(),
            "classification": int(row[3]),
            "filters": document if isinstance(document, dict) else json.loads(document),
            "created_at": row[5],
            "updated_at": row[6],
        }
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def _save(connection, username, context, classification, filters):
    cursor = connection.cursor()
    try:
        document = cursor.var(oracledb.DB_TYPE_CLOB)
        document.setvalue(
            0,
            json.dumps(filters, ensure_ascii=False, separators=(",", ":")),
        )
        sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            f"{PACKAGE}.SALVAR",
            [username, context, classification, document, sequence],
        )
        return int(sequence.getvalue())
    finally:
        cursor.close()


def test_filter_preference_package_identity_read_autosave_overwrite_and_rollback():
    """Exercita os três contextos e confirma que nada persiste após rollback."""
    connection = _connection()
    username = f"CODEX_FILTER_{uuid.uuid4().hex.upper()}"
    other_user = f"CODEX_OTHER_{uuid.uuid4().hex.upper()}"
    group_classification = uuid.uuid4().int % 9_000_000_000 + 1
    contexts = (
        ("C", None, 0),
        ("G", group_classification, group_classification),
        ("P", None, 0),
    )

    try:
        for context, classification_parameter, expected_classification in contexts:
            assert _read(connection, username, context, classification_parameter) is None

            initial_filters = {"search": f"Inicial {context}", "status": "all"}
            initial_sequence = _save(
                connection,
                username.lower(),
                context.lower(),
                classification_parameter,
                initial_filters,
            )
            created = _read(connection, username, context, classification_parameter)

            assert created["sequence"] == initial_sequence
            assert created["username"] == username
            assert created["context"] == context
            assert created["classification"] == expected_classification
            assert created["filters"] == initial_filters

            replacement_filters = {
                "search": f"Substituído {context}",
                "status": "inactive",
                "role": "E",
            }
            replacement_sequence = _save(
                connection,
                username,
                context,
                expected_classification,
                replacement_filters,
            )
            replaced = _read(connection, username, context, expected_classification)

            assert replacement_sequence == initial_sequence
            assert replaced["sequence"] == initial_sequence
            assert replaced["filters"] == replacement_filters
            assert replaced["updated_at"] >= replaced["created_at"]

        # A preferência não pode ser lida por outra identidade.
        assert _read(connection, other_user, "C") is None
    finally:
        try:
            connection.rollback()
        finally:
            connection.close()

    verification = _connection()
    try:
        for context, classification_parameter, _ in contexts:
            assert _read(
                verification, username, context, classification_parameter
            ) is None
        assert _read(verification, other_user, "C") is None
    finally:
        verification.rollback()
        verification.close()


@pytest.mark.parametrize(
    ("username", "context", "classification", "filters", "expected_error"),
    [
        ("  ", "C", None, {"search": "x"}, "ORA-20111"),
        ("CODEX_VALIDATION", "X", None, {"search": "x"}, "ORA-20112"),
        ("CODEX_VALIDATION", "G", 0, {"search": "x"}, "ORA-20113"),
        ("CODEX_VALIDATION", "P", 10, {"search": "x"}, "ORA-20113"),
        ("CODEX_VALIDATION", "C", None, [], "ORA-20114"),
    ],
)
def test_filter_preference_package_rejects_invalid_identity_context_or_json(
    username, context, classification, filters, expected_error
):
    connection = _connection()
    try:
        if expected_error == "ORA-20114":
            with pytest.raises(oracledb.DatabaseError, match=expected_error):
                _save(connection, username, context, classification, filters)
        else:
            with pytest.raises(oracledb.DatabaseError, match=expected_error):
                _read(connection, username, context, classification)
    finally:
        connection.rollback()
        connection.close()


def test_filter_preference_table_rejects_invalid_context_constraint():
    connection = _connection()
    cursor = connection.cursor()
    try:
        with pytest.raises(oracledb.DatabaseError, match="ORA-02290"):
            cursor.execute(
                """
                INSERT INTO interface_preferencia_filtro_cadastro (
                    nr_sequencia,
                    nm_usuario,
                    ie_contexto,
                    nr_seq_classificacao,
                    ds_filtros
                ) VALUES (
                    interface_preferencia_filtro_cadastro_seq.NEXTVAL,
                    :username,
                    'X',
                    0,
                    TO_CLOB('{}')
                )
                """,
                username=f"CODEX_CK_{uuid.uuid4().hex.upper()}",
            )
    finally:
        cursor.close()
        connection.rollback()
        connection.close()
