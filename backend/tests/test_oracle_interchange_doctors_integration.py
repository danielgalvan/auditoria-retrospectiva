"""Integração com o catálogo de médicos, revertida após a validação."""

import os

import oracledb
import pytest

from app.database.connection import get_connection
from app.services.interchange_doctor_catalog import get_interchange_doctor_catalog


PACKAGE = "INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK"


def _connection():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    connection.autocommit = False
    return connection


def test_catalog_activation_and_save_are_rollback_safe():
    connection = _connection()
    try:
        catalog = get_interchange_doctor_catalog(connection)
        if not catalog:
            pytest.skip("Não há membros em grupos de auditoria ativos e habilitados.")

        original = catalog[0]
        desired_active = not original["active"]
        cursor = connection.cursor()
        try:
            cursor.callproc(
                f"{PACKAGE}.SALVAR_MEDICO",
                [int(original["code"]), "S" if desired_active else "N", "CODEX_TEST"],
            )
        finally:
            cursor.close()

        updated = next(
            doctor
            for doctor in get_interchange_doctor_catalog(connection)
            if doctor["code"] == original["code"]
        )
        assert updated["active"] is desired_active
        assert updated["updatedBy"] == "CODEX_TEST"
    finally:
        try:
            connection.rollback()
        finally:
            connection.close()

    verification = _connection()
    try:
        restored = next(
            doctor
            for doctor in get_interchange_doctor_catalog(verification)
            if doctor["code"] == original["code"]
        )
        assert restored["active"] is original["active"]
        assert restored["updatedBy"] == original["updatedBy"]
    finally:
        verification.rollback()
        verification.close()


def test_save_rejects_sequence_not_in_catalog():
    connection = _connection()
    cursor = connection.cursor()
    try:
        catalog = get_interchange_doctor_catalog(connection)
        invalid_sequence = max((int(doctor["code"]) for doctor in catalog), default=0) + 1
        with pytest.raises(oracledb.DatabaseError, match="ORA-20033"):
            cursor.callproc(f"{PACKAGE}.SALVAR_MEDICO", [invalid_sequence, "S", "CODEX_TEST"])
    finally:
        try:
            connection.rollback()
        finally:
            cursor.close()
            connection.close()


def test_individual_role_override_is_rollback_safe():
    connection = _connection()
    try:
        catalog = get_interchange_doctor_catalog(connection)
        if not catalog:
            pytest.skip("Não há membros em grupos de auditoria ativos e habilitados.")

        original = catalog[0]
        next_role = {"Gestão": "E", "Enfermagem": "M", "Médica": "G"}.get(
            original["role"], "G"
        )
        cursor = connection.cursor()
        try:
            cursor.callproc(
                f"{PACKAGE}.SALVAR_PAPEL",
                [int(original["code"]), next_role, "CODEX_TEST"],
            )
        finally:
            cursor.close()

        updated = next(
            doctor
            for doctor in get_interchange_doctor_catalog(connection)
            if doctor["code"] == original["code"]
        )
        expected_role = {"G": "Gestão", "E": "Enfermagem", "M": "Médica"}[next_role]
        assert updated["role"] == expected_role
        assert updated["updatedBy"] == "CODEX_TEST"
    finally:
        try:
            connection.rollback()
        finally:
            connection.close()

    verification = _connection()
    try:
        restored = next(
            doctor
            for doctor in get_interchange_doctor_catalog(verification)
            if doctor["code"] == original["code"]
        )
        assert restored["role"] == original["role"]
        assert restored["updatedBy"] == original["updatedBy"]
    finally:
        verification.rollback()
        verification.close()
