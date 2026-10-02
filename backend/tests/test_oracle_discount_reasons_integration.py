"""Integração real das configurações de motivos, revertida ao final dos testes."""

import os
import uuid

import oracledb
import pytest

from app.database.connection import get_connection

CATALOG_PACKAGE = "INTERFACE_CADASTRO_MOTIVO_AUDITORIA_PCK"
GLOSAS_PACKAGE = "INTERFACE_AUDITORIA_GLOSAS_PCK"
ESTABLISHMENT = int(os.getenv("ORACLE_TEST_ESTABLISHMENT", "1"))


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


def _gloss_with_empty_opinion(connection, sequence, username):
    cursor = connection.cursor()
    try:
        cursor.callproc(
            f"{GLOSAS_PACKAGE}.GLOSAR_OCORRENCIA",
            [1, 1, 1, 1, sequence, None, None, None, None, ESTABLISHMENT, username],
        )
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


def test_required_opinion_and_tasy_opinion_update_are_rollback_safe():
    connection = _connection()
    username = f"CODEX_REASON_{uuid.uuid4().hex.upper()}"
    try:
        reasons = _catalog(connection, "N")
        if not reasons:
            pytest.skip("O catálogo Tasy não tem motivo de glosa elegível.")

        original = reasons[0]
        replacement_opinion = f"Parecer temporário {uuid.uuid4().hex}"
        _save(
            connection,
            original["sequence"],
            "N",
            True,
            True,
            username,
            replacement_opinion,
            update_opinion=True,
        )

        changed = next(
            reason
            for reason in _catalog(connection, "N")
            if reason["sequence"] == original["sequence"]
        )
        assert changed["active"] is True
        assert changed["requires_opinion"] is True
        assert changed["opinion"] == replacement_opinion

        with pytest.raises(oracledb.DatabaseError, match="ORA-20005"):
            _gloss_with_empty_opinion(connection, original["sequence"], username)
    finally:
        try:
            connection.rollback()
        finally:
            connection.close()

    verification = _connection()
    try:
        restored = next(
            reason
            for reason in _catalog(verification, "N")
            if reason["sequence"] == original["sequence"]
        )
        assert restored["active"] is original["active"]
        assert restored["requires_opinion"] is original["requires_opinion"]
        assert restored["opinion"] == original["opinion"]
    finally:
        verification.rollback()
        verification.close()
