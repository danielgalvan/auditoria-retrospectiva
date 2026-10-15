"""Integração da elegibilidade e configuração do catálogo TISS, revertida ao final."""

import json
import os
import uuid

import oracledb
import pytest

from app.database.connection import get_connection

PACKAGE = "INTERFACE_CADASTRO_MOTIVO_GLOSA_TISS_PCK"
ELIGIBLE_VIEW = "INTERFACE_MOTIVO_GLOSA_TISS_ELEGIVEL_V"


def test_catalog_package_matches_the_version_eligible_view():
    connection = _connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute(f"SELECT nr_sequencia FROM {ELIGIBLE_VIEW} ORDER BY ds_motivo_tiss, nr_sequencia")
            eligible_sequences = [int(row[0]) for row in cursor.fetchall()]
        catalog = _catalog(connection)

        assert [int(row[0]) for row in catalog] == eligible_sequences
        assert [(str(row[2]).strip(), int(row[0])) for row in catalog] == sorted(
            (str(row[2]).strip(), int(row[0])) for row in catalog
        )
    finally:
        connection.rollback()
        connection.close()


def test_save_enabled_reason_is_visible_and_rollback_safe():
    connection = _connection()
    username = f"CODEX_TISS_{uuid.uuid4().hex.upper()}"
    try:
        catalog = _catalog(connection)
        if not catalog:
            pytest.skip("O catálogo não tem motivos elegíveis para validar a gravação.")

        sequence = int(catalog[0][0])
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT ie_habilitado, nm_usuario FROM interface_motivo_glosa_tiss_config "
                "WHERE nr_seq_motivo_glosa = :sequence",
                sequence=sequence,
            )
            original = cursor.fetchone()
            cursor.execute("SAVEPOINT tiss_glosa_catalog_test")

        enabled = "N" if catalog[0][3] == "S" else "S"
        assert _save(connection, [sequence], enabled, username) == 1

        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT ie_habilitado, nm_usuario FROM interface_motivo_glosa_tiss_config "
                "WHERE nr_seq_motivo_glosa = :sequence",
                sequence=sequence,
            )
            changed = cursor.fetchone()

        assert changed == (enabled, username)
        with connection.cursor() as cursor:
            cursor.execute("ROLLBACK TO tiss_glosa_catalog_test")
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT ie_habilitado, nm_usuario FROM interface_motivo_glosa_tiss_config "
                "WHERE nr_seq_motivo_glosa = :sequence",
                sequence=sequence,
            )
            restored = cursor.fetchone()
        assert restored == original
    finally:
        connection.rollback()
        connection.close()


def test_save_opinion_requirement_is_rollback_safe():
    connection = _connection()
    username = f"CODEX_TISS_{uuid.uuid4().hex.upper()}"
    try:
        catalog = _catalog(connection)
        if not catalog:
            pytest.skip("O catálogo não tem motivos elegíveis para validar a gravação.")

        sequence = int(catalog[0][0])
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT ie_habilitado, ie_obriga_parecer, nm_usuario "
                "FROM interface_motivo_glosa_tiss_config "
                "WHERE nr_seq_motivo_glosa = :sequence",
                sequence=sequence,
            )
            original = cursor.fetchone()
            cursor.execute("SAVEPOINT tiss_glosa_opinion_test")

        requires_opinion = "N" if catalog[0][4] == "S" else "S"
        assert _save_configuration(connection, [sequence], None, requires_opinion, username) == 1

        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT ie_habilitado, ie_obriga_parecer, nm_usuario "
                "FROM interface_motivo_glosa_tiss_config "
                "WHERE nr_seq_motivo_glosa = :sequence",
                sequence=sequence,
            )
            changed = cursor.fetchone()

        assert changed == (original[0] if original else "N", requires_opinion, username)
        with connection.cursor() as cursor:
            cursor.execute("ROLLBACK TO tiss_glosa_opinion_test")
            cursor.execute(
                "SELECT ie_habilitado, ie_obriga_parecer, nm_usuario "
                "FROM interface_motivo_glosa_tiss_config "
                "WHERE nr_seq_motivo_glosa = :sequence",
                sequence=sequence,
            )
            restored = cursor.fetchone()
        assert restored == original
    finally:
        connection.rollback()
        connection.close()


def test_save_rejects_a_reason_outside_the_active_tiss_version():
    connection = _connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                f"""
                SELECT motivo.nr_sequencia
                  FROM tiss_motivo_glosa motivo
                 WHERE NOT EXISTS (
                           SELECT 1
                             FROM {ELIGIBLE_VIEW} elegivel
                            WHERE elegivel.nr_sequencia = motivo.nr_sequencia
                       )
                   AND ROWNUM = 1
                """
            )
            row = cursor.fetchone()
        if row is None:
            pytest.skip("O Tasy não tem motivos fora da versão TISS atual para validar.")

        with pytest.raises(oracledb.DatabaseError, match="ORA-20213"):
            _save(connection, [int(row[0])], "S", "CODEX_TISS_TEST")
    finally:
        connection.rollback()
        connection.close()


@pytest.mark.parametrize(
    ("sequences_json", "enabled", "username", "oracle_error"),
    [
        ("[]", "S", "CODEX", "ORA-20212"),
        ("[0]", "S", "CODEX", "ORA-20212"),
        ("[1]", "X", "CODEX", "ORA-20211"),
        ("[1]", "S", "", "ORA-20211"),
    ],
)
def test_save_rejects_invalid_payloads(sequences_json, enabled, username, oracle_error):
    connection = _connection()
    try:
        with pytest.raises(oracledb.DatabaseError, match=oracle_error):
            _save_json(connection, sequences_json, enabled, username)
    finally:
        connection.rollback()
        connection.close()


def _connection():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    connection.autocommit = False
    return connection


def _catalog(connection):
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(f"{PACKAGE}.OBTER_CATALOGO", [output])
        result_cursor = output.getvalue()
        return result_cursor.fetchall()
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def _save(connection, sequences, enabled, username):
    return _save_json(connection, json.dumps(sequences), enabled, username)


def _save_json(connection, sequences_json, enabled, username):
    cursor = connection.cursor()
    try:
        sequences = cursor.var(oracledb.DB_TYPE_CLOB)
        sequences.setvalue(0, sequences_json)
        updated_count = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            f"{PACKAGE}.SALVAR_HABILITACAO",
            [sequences, enabled, username, updated_count],
        )
        return int(updated_count.getvalue() or 0)
    finally:
        cursor.close()


def _save_configuration(connection, sequences, enabled, requires_opinion, username):
    cursor = connection.cursor()
    try:
        sequences_json = cursor.var(oracledb.DB_TYPE_CLOB)
        sequences_json.setvalue(0, json.dumps(sequences))
        updated_count = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            f"{PACKAGE}.SALVAR_CONFIGURACAO",
            [sequences_json, enabled, requires_opinion, username, updated_count],
        )
        return int(updated_count.getvalue() or 0)
    finally:
        cursor.close()
