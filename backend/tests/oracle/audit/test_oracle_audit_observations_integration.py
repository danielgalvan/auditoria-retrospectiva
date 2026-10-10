"""Integração Oracle das observações da auditoria."""

import os

import oracledb

from app.database.connection import get_connection
from tests.oracle_helpers import _number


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
        observation_sequence = int(sequence.getvalue())
        assert observation_sequence > 0
        cursor.execute(
            """
            SELECT ds_observacao, nm_usuario, nr_seq_analise
              FROM pls_analise_observacao
             WHERE nr_sequencia = :sequence
            """,
            sequence=observation_sequence,
        )
        created = cursor.fetchone()
        assert created is not None
        assert created[0].strip() == "teste integração"
        assert created[1].strip() == os.getenv("ORACLE_TEST_USER", "t3590")
        assert int(created[2]) == audit

        cursor.callproc(
            "INTERFACE_AUDITORIA_OBSERVACOES_PCK.ALTERAR_AUDITORIA",
            [
                audit,
                observation_sequence,
                "teste integração atualizado",
                os.getenv("ORACLE_TEST_USER", "t3590"),
            ],
        )
        cursor.execute(
            """
            SELECT ds_observacao, nm_usuario
              FROM pls_analise_observacao
             WHERE nr_sequencia = :sequence
               AND nr_seq_analise = :audit
            """,
            sequence=observation_sequence,
            audit=audit,
        )
        updated = cursor.fetchone()
        assert updated is not None
        assert updated[0].strip() == "teste integração atualizado"
        assert updated[1].strip() == os.getenv("ORACLE_TEST_USER", "t3590")

        cursor.callproc(
            "INTERFACE_AUDITORIA_OBSERVACOES_PCK.EXCLUIR_AUDITORIA",
            [audit, observation_sequence],
        )
        cursor.execute(
            "SELECT COUNT(*) FROM pls_analise_observacao WHERE nr_sequencia = :sequence",
            sequence=observation_sequence,
        )
        assert cursor.fetchone()[0] == 0

        connection.rollback()
        cursor.close()
    finally:
        connection.close()
