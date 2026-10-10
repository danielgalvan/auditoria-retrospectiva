"""Integração real das configurações de motivos, revertida ao final dos testes."""

import os
import uuid

import oracledb
import pytest

from app.database.connection import get_connection

CATALOG_PACKAGE = "INTERFACE_CADASTRO_MOTIVO_AUDITORIA_PCK"
GLOSAS_PACKAGE = "INTERFACE_AUDITORIA_GLOSAS_PCK"
ESTABLISHMENT = int(os.getenv("ORACLE_TEST_ESTABLISHMENT", "1"))


@pytest.mark.parametrize("situation,medical,account_type,target,scope,expected", [
    ("A", "S", None, "L", "A", "S"),
    ("A", None, "A", "L", "A", "S"),
    ("I", "S", "L", "L", "A", "N"),
    ("A", "N", "L", "L", "A", "N"),
    ("A", "S", "L", "I", "A", "N"),
    ("A", "S", "I", "I", "A", "S"),
    ("A", "S", "I", "I", "C", "N"),
    ("A", "S", "L", None, "C", "S"),
    ("A", "S", "L", "L", "invalid", "N"),
])
def test_glosa_eligibility_matches_the_operation_scope(situation, medical, account_type, target, scope, expected):
    connection = _connection()
    try:
        with connection.cursor() as cursor:
            result = cursor.callfunc(f"{GLOSAS_PACKAGE}.MOTIVO_ELEGIVEL", str,
                [situation, medical, account_type, "N", "N", "N", "N", "N", "N", target, scope])
        assert result == expected
    finally:
        connection.rollback()
        connection.close()


@pytest.mark.parametrize("restricted_flag", range(6))
def test_glosa_catalog_excludes_restricted_operations(restricted_flag):
    flags = ["N"] * 6
    flags[restricted_flag] = "S"
    connection = _connection()
    try:
        with connection.cursor() as cursor:
            assert cursor.callfunc(f"{GLOSAS_PACKAGE}.MOTIVO_ELEGIVEL", str,
                ["A", "S", "L", *flags, "L", "A"]) == "N"
    finally:
        connection.rollback()
        connection.close()


def test_invalid_occurrence_state_is_rejected_before_any_native_write():
    connection = _connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SAVEPOINT glosa_validation_review")
            with pytest.raises(oracledb.DatabaseError, match="ORA-20001"):
                cursor.callproc(f"{GLOSAS_PACKAGE}.ALTERAR_SITUACAO_OCORRENCIA", [-1, "invalid", "CODEX_REVIEW", -1])
            cursor.execute("ROLLBACK TO glosa_validation_review")
    finally:
        connection.rollback()
        connection.close()


def _connection():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    connection.autocommit = False
    return connection


def _catalog(connection, motive_type):
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(f"{CATALOG_PACKAGE}.OBTER_CATALOGO", [ESTABLISHMENT, motive_type, output])
        result_cursor = output.getvalue()
        return [
            {
                "sequence": int(row[0]),
                "description": str(row[1]).strip(),
                "opinion": str(row[2] or "").strip(),
                "configuration_sequence": int(row[3]) if row[3] is not None else None,
                "active": row[4] == "S",
                "requires_opinion": row[5] == "S",
                "updated_by": str(row[6]).strip() if row[6] else None,
            }
            for row in result_cursor.fetchall()
        ]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def _save(connection, sequence, motive_type, active, requires_opinion, username, opinion=None, update_opinion=False):
    cursor = connection.cursor()
    try:
        cursor.callproc(
            f"{CATALOG_PACKAGE}.SALVAR_MOTIVO",
            [
                sequence,
                ESTABLISHMENT,
                motive_type,
                "S" if active else "N",
                "S" if requires_opinion else "N",
                opinion,
                "S" if update_opinion else "N",
                username,
            ],
        )
    finally:
        cursor.close()


def _account_type(connection, sequence):
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT ie_tipo_conta
              FROM pls_mot_lib_analise_conta
             WHERE nr_sequencia = :sequence
               AND cd_estabelecimento = :establishment
            """,
            sequence=sequence,
            establishment=ESTABLISHMENT,
        )
        row = cursor.fetchone()
        return str(row[0]).strip() if row and row[0] else "L"
    finally:
        cursor.close()


def _visible_motive_sequences(connection, motive_type, account_type):
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            f"{GLOSAS_PACKAGE}.OBTER_MOTIVOS_GLOSA",
            [ESTABLISHMENT, account_type, motive_type, output],
        )
        result_cursor = output.getvalue()
        return {int(row[0]) for row in result_cursor.fetchall()}
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def _apply_with_empty_opinion(connection, sequence, username, motive_type):
    """Exercita somente validação: deve falhar antes das rotinas nativas com commit."""
    cursor = connection.cursor()
    try:
        if motive_type == "N":
            cursor.callproc(f"{GLOSAS_PACKAGE}.GLOSAR_OCORRENCIA",
                [1, 1, 1, 1, sequence, None, None, None, None, ESTABLISHMENT, username])
        else:
            transaction = cursor.var(int)
            cursor.callproc(f"{GLOSAS_PACKAGE}.LIBERAR_OCORRENCIA",
                [1, 1, 1, 1, sequence, None, transaction, None, None, None, ESTABLISHMENT, username])
    finally:
        cursor.close()


@pytest.mark.parametrize("motive_type", ["N", "S"])
def test_reason_configuration_catalog_and_type_are_transactional(motive_type):
    connection = _connection()
    username = f"CODEX_REASON_{uuid.uuid4().hex.upper()}"
    try:
        reasons = _catalog(connection, motive_type)
        if not reasons:
            pytest.skip(f"O catálogo Tasy não tem motivo elegível do tipo {motive_type}.")

        original = reasons[0]
        desired_active = not original["active"]
        desired_requires_opinion = not original["requires_opinion"]
        _save(
            connection,
            original["sequence"],
            motive_type,
            desired_active,
            desired_requires_opinion,
            username,
        )

        updated = next(
            reason
            for reason in _catalog(connection, motive_type)
            if reason["sequence"] == original["sequence"]
        )
        assert updated["active"] is desired_active
        assert updated["requires_opinion"] is desired_requires_opinion
        assert updated["updated_by"] == username
        if desired_active:
            account_type = _account_type(connection, original["sequence"])
            assert original["sequence"] in _visible_motive_sequences(
                connection, motive_type, account_type
            )
    finally:
        try:
            connection.rollback()
        finally:
            connection.close()

    verification = _connection()
    try:
        restored = next(
            reason
            for reason in _catalog(verification, motive_type)
            if reason["sequence"] == original["sequence"]
        )
        assert restored["active"] is original["active"]
        assert restored["requires_opinion"] is original["requires_opinion"]
        assert restored["opinion"] == original["opinion"]
    finally:
        verification.rollback()
        verification.close()


@pytest.mark.parametrize("motive_type", ["N", "S"])
def test_required_opinion_and_tasy_opinion_update_are_rollback_safe(motive_type):
    connection = _connection()
    username = f"CODEX_REASON_{uuid.uuid4().hex.upper()}"
    try:
        reasons = _catalog(connection, motive_type)
        if not reasons:
            pytest.skip("O catálogo Tasy não tem motivo de glosa elegível.")

        original = reasons[0]
        replacement_opinion = f"Parecer temporário {uuid.uuid4().hex}"
        _save(
            connection,
            original["sequence"],
            motive_type,
            True,
            True,
            username,
            replacement_opinion,
            update_opinion=True,
        )

        changed = next(
            reason
            for reason in _catalog(connection, motive_type)
            if reason["sequence"] == original["sequence"]
        )
        assert changed["active"] is True
        assert changed["requires_opinion"] is True
        assert changed["opinion"] == replacement_opinion

        with pytest.raises(oracledb.DatabaseError, match="ORA-20005"):
            _apply_with_empty_opinion(connection, original["sequence"], username, motive_type)
    finally:
        try:
            connection.rollback()
        finally:
            connection.close()

    verification = _connection()
    try:
        restored = next(
            reason
            for reason in _catalog(verification, motive_type)
            if reason["sequence"] == original["sequence"]
        )
        assert restored["active"] is original["active"]
        assert restored["requires_opinion"] is original["requires_opinion"]
        assert restored["opinion"] == original["opinion"]
    finally:
        verification.rollback()
        verification.close()


@pytest.mark.parametrize("motive_type", ["N", "S"])
def test_inactive_reason_cannot_gloss_or_release_and_is_hidden_from_catalog(motive_type):
    connection = _connection()
    try:
        reasons = _catalog(connection, motive_type)
        if not reasons:
            pytest.skip(f"Não há motivo elegível do tipo {motive_type}.")
        original = reasons[0]
        _save(connection, original["sequence"], motive_type, False, False, "CODEX_REVIEW")
        assert original["sequence"] not in _visible_motive_sequences(connection, motive_type, _account_type(connection, original["sequence"]))
        with connection.cursor() as cursor:
            cursor.execute("SAVEPOINT glosa_validation_review")
        with pytest.raises(oracledb.DatabaseError, match="ORA-20004"):
            _apply_with_empty_opinion(connection, original["sequence"], "CODEX_REVIEW", motive_type)
        with connection.cursor() as cursor:
            cursor.execute("ROLLBACK TO glosa_validation_review")
    finally:
        connection.rollback()
        connection.close()
