"""Integração rollback-safe; inserts podem avançar a sequence Oracle."""

import json
import os
import uuid

import oracledb
import pytest

from app.database.connection import get_connection

PREFERENCE_PACKAGE = "INTERFACE_PREFERENCIA_AUDITORIA_PCK"


def _connection():
    return get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))


def _get_preference(connection, preference_type, scope_type, scope_key, context="A"):
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            f"{PREFERENCE_PACKAGE}.OBTER",
            [preference_type, scope_type, scope_key, output, context],
        )
        result_cursor = output.getvalue()
        row = result_cursor.fetchone()
        if row is None:
            return None

        document = row[4].read() if hasattr(row[4], "read") else row[4]
        if isinstance(document, bytes):
            document = document.decode("utf-8")
        parsed_document = (
            document if isinstance(document, dict) else json.loads(document)
        )
        return {
            "sequence": int(row[0]),
            "preferenceType": str(row[1]).strip(),
            "scopeType": str(row[2]).strip(),
            "scopeKey": str(row[3]).strip(),
            "preference": parsed_document,
            "createdBy": str(row[5]).strip(),
            "updatedBy": str(row[6]).strip(),
            "createdAt": row[7],
            "updatedAt": row[8],
        }
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def _get_resolved_scope(
    connection,
    preference_type,
    user_key,
    profile_key,
    area_key,
    context="A",
):
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            f"{PREFERENCE_PACKAGE}.OBTER_RESOLVIDA",
            [
                preference_type,
                context,
                "AUTO",
                user_key,
                profile_key,
                area_key,
                output,
            ],
        )
        result_cursor = output.getvalue()
        row = result_cursor.fetchone()
        if row is None:
            return None
        return str(row[2]).strip(), str(row[3]).strip()
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def _save_preference(
    connection,
    preference_type,
    scope_type,
    scope_key,
    preference,
    username,
    context="A",
):
    cursor = connection.cursor()
    try:
        document = cursor.var(oracledb.DB_TYPE_CLOB)
        document.setvalue(
            0,
            json.dumps(
                preference,
                ensure_ascii=False,
                separators=(",", ":"),
            ),
        )
        sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            f"{PREFERENCE_PACKAGE}.SALVAR",
            [
                preference_type,
                scope_type,
                scope_key,
                document,
                username,
                sequence,
                context,
            ],
        )
        return int(sequence.getvalue())
    finally:
        cursor.close()


def _delete_preference(connection, preference_type, scope_type, scope_key, context="A"):
    cursor = connection.cursor()
    try:
        cursor.callproc(
            f"{PREFERENCE_PACKAGE}.EXCLUIR",
            [preference_type, scope_type, scope_key, context],
        )
    finally:
        cursor.close()


def _available_area_scope(connection):
    for preference_type in ("L", "O"):
        for area in ("G", "E", "M"):
            if _get_preference(connection, preference_type, "A", area) is None:
                return preference_type, area
    return None


def test_preference_package_crud_scopes_audit_and_rollback_are_safe():
    """Exercita CRUD e sobrescrita sem deixar preferências de teste persistidas."""
    connection = _connection()
    token = uuid.uuid4().hex.upper()
    user_scope_key = f"CODEX_PREF_{token}"
    profile_numeric_key = str(10_000_000 + uuid.uuid4().int % 90_000_000)
    profile_scope_key = f"0{profile_numeric_key}"
    area_scope = None

    try:
        if _get_preference(connection, "L", "U", user_scope_key) is not None:
            pytest.skip(
                "Chave aleatória de usuário já existe; evitando sobrescrevê-la."
            )
        if _get_preference(connection, "O", "P", profile_scope_key) is not None:
            pytest.skip("Chave aleatória de perfil já existe; evitando sobrescrevê-la.")
        area_scope = _available_area_scope(connection)
        if area_scope is None:
            pytest.skip(
                "Todos os escopos de área já estão ocupados; sem alteração compartilhada."
            )

        # Usuário: criação e sobrescrita preservam a sequência/criação e atualizam
        # conteúdo, data e autor da última alteração.
        first_document = {"columns": ["auditNumber"], "label": "Inicial"}
        replacement_document = {
            "columns": ["status", "auditNumber"],
            "label": "Atualizada",
        }
        first_sequence = _save_preference(
            connection,
            "L",
            "U",
            user_scope_key,
            first_document,
            "codex_pref_creator",
        )
        created = _get_preference(connection, "L", "U", user_scope_key)
        assert created["sequence"] == first_sequence
        assert created["preference"] == first_document
        assert created["createdBy"] == "codex_pref_creator"
        assert created["updatedBy"] == "codex_pref_creator"

        overwritten_sequence = _save_preference(
            connection,
            "L",
            "U",
            user_scope_key,
            replacement_document,
            "codex_pref_modifier",
        )
        overwritten = _get_preference(connection, "L", "U", user_scope_key)
        assert overwritten_sequence == first_sequence
        assert overwritten["sequence"] == first_sequence
        assert overwritten["preference"] == replacement_document
        assert overwritten["createdBy"] == "codex_pref_creator"
        assert overwritten["updatedBy"] == "codex_pref_modifier"
        assert overwritten["updatedAt"] >= overwritten["createdAt"]

        # A preferência da tabela de itens faturados usa o mesmo usuário e tipo,
        # mas fica isolada da preferência da listagem de auditorias.
        billing_document = {
            "columnOrder": ["status", "provider"],
            "sortColumnId": "provider",
        }
        _save_preference(
            connection,
            "L",
            "U",
            user_scope_key,
            billing_document,
            "codex_pref_billing",
            context="B",
        )
        billing_preference = _get_preference(
            connection, "L", "U", user_scope_key, context="B"
        )
        assert billing_preference["preference"] == billing_document
        assert (
            _get_preference(connection, "L", "U", user_scope_key)["preference"]
            == replacement_document
        )
        _delete_preference(connection, "L", "U", user_scope_key, context="B")
        assert (
            _get_preference(connection, "L", "U", user_scope_key, context="B") is None
        )

        # Perfil: a chave numérica com zeros à esquerda é normalizada pelo package.
        profile_document = {"criteria": [{"column": "auditNumber", "direction": "ASC"}]}
        _save_preference(
            connection,
            "O",
            "P",
            profile_scope_key,
            profile_document,
            "codex_pref_profile",
        )
        profile = _get_preference(connection, "O", "P", profile_scope_key)
        assert profile["scopeKey"] == profile_numeric_key
        assert profile["preference"] == profile_document
        assert profile["updatedBy"] == "codex_pref_profile"

        # Área: seleciona uma chave atualmente ausente para não sobrescrever
        # configuração compartilhada; a transação será revertida ao final.
        area_type, area_key = area_scope
        area_document = {"criteria": [{"column": "status", "direction": "DESC"}]}
        _save_preference(
            connection,
            area_type,
            "A",
            area_key,
            area_document,
            "codex_pref_area",
        )
        area = _get_preference(connection, area_type, "A", area_key)
        assert area["scopeKey"] == area_key
        assert area["preference"] == area_document
        assert area["updatedBy"] == "codex_pref_area"

        # Excluir O/P não remove L/U ou a configuração do escopo A.
        _delete_preference(connection, "O", "P", profile_scope_key)
        assert _get_preference(connection, "O", "P", profile_scope_key) is None
        assert _get_preference(connection, "L", "U", user_scope_key) is not None
        assert _get_preference(connection, area_type, "A", area_key) is not None
    finally:
        # O package não faz COMMIT. Reverte inclusive em caso de falha de assert.
        try:
            connection.rollback()
        finally:
            connection.close()

    # Confirma em outra sessão que nenhum dado de teste sobreviveu ao rollback.
    verification = _connection()
    try:
        assert _get_preference(verification, "L", "U", user_scope_key) is None
        assert _get_preference(verification, "O", "P", profile_scope_key) is None
        if area_scope is not None:
            area_type, area_key = area_scope
            assert _get_preference(verification, area_type, "A", area_key) is None
    finally:
        verification.rollback()
        verification.close()


def test_preference_package_resolves_user_then_profile_then_area():
    connection = _connection()
    token = uuid.uuid4().hex.upper()
    user_key = f"CODEX_RESOLVE_{token}"
    profile_key = str(10_000_000 + uuid.uuid4().int % 90_000_000)
    area_scope = _available_area_scope(connection)

    try:
        if area_scope is None:
            pytest.skip("Todos os escopos de área já estão ocupados.")

        preference_type, area_key = area_scope
        if _get_preference(connection, preference_type, "U", user_key) is not None:
            pytest.skip("Chave aleatória de usuário já existe.")
        if _get_preference(connection, preference_type, "P", profile_key) is not None:
            pytest.skip("Chave aleatória de perfil já existe.")

        _save_preference(
            connection,
            preference_type,
            "U",
            user_key,
            {"resolution": "user"},
            "codex_resolver",
        )
        _save_preference(
            connection,
            preference_type,
            "P",
            profile_key,
            {"resolution": "profile"},
            "codex_resolver",
        )
        _save_preference(
            connection,
            preference_type,
            "A",
            area_key,
            {"resolution": "area"},
            "codex_resolver",
        )

        keys = (user_key, profile_key, area_key)
        assert _get_resolved_scope(connection, preference_type, *keys) == (
            "U",
            user_key,
        )

        _delete_preference(connection, preference_type, "U", user_key)
        assert _get_resolved_scope(connection, preference_type, *keys) == (
            "P",
            profile_key,
        )

        _delete_preference(connection, preference_type, "P", profile_key)
        assert _get_resolved_scope(connection, preference_type, *keys) == (
            "A",
            area_key,
        )

        _delete_preference(connection, preference_type, "A", area_key)
        assert _get_resolved_scope(connection, preference_type, *keys) is None
    finally:
        connection.rollback()
        connection.close()


@pytest.mark.parametrize(
    ("preference_type", "scope_type", "scope_key", "expected_error"),
    [
        ("X", "U", "CODEX_INVALID_SCOPE", "ORA-20091"),
        ("L", "X", "CODEX_INVALID_SCOPE", "ORA-20092"),
        ("L", "P", "not-a-number", "ORA-20093"),
        ("L", "A", "invalid", "ORA-20093"),
    ],
)
def test_preference_package_rejects_invalid_preference_and_scope_keys(
    preference_type, scope_type, scope_key, expected_error
):
    connection = _connection()
    try:
        with pytest.raises(oracledb.DatabaseError, match=expected_error):
            _get_preference(connection, preference_type, scope_type, scope_key)
    finally:
        connection.rollback()
        connection.close()


def test_preference_package_rejects_invalid_context():
    connection = _connection()
    try:
        with pytest.raises(oracledb.DatabaseError, match="ORA-20098"):
            _get_preference(connection, "L", "U", "CODEX_INVALID_CONTEXT", context="X")
    finally:
        connection.rollback()
        connection.close()


@pytest.mark.parametrize(
    ("preference_type", "scope_type", "context", "expected_error"),
    [
        ("O", "U", "B", "ORA-20099"),
        ("L", "P", "B", "ORA-20100"),
        ("O", "U", "C", "ORA-20099"),
        ("L", "A", "C", "ORA-20100"),
    ],
)
def test_preference_package_rejects_invalid_context_type_and_scope(
    preference_type, scope_type, context, expected_error
):
    connection = _connection()
    try:
        with pytest.raises(oracledb.DatabaseError, match=expected_error):
            _get_preference(
                connection,
                preference_type,
                scope_type,
                "CODEX_INVALID_CONTEXT_SCOPE",
                context=context,
            )
    finally:
        connection.rollback()
        connection.close()


def test_preference_package_rejects_non_object_json_and_invalid_table_constraints():
    connection = _connection()
    token = uuid.uuid4().hex.upper()
    scope_key = f"CODEX_PREF_JSON_{token}"
    cursor = connection.cursor()
    try:
        with pytest.raises(oracledb.DatabaseError, match="ORA-20094"):
            _save_preference(
                connection,
                "L",
                "U",
                scope_key,
                [],
                "codex_pref_json",
            )

        invalid_rows = (
            ("X", "U", f"CODEX_CK_TYPE_{token}", "{}"),
            ("L", "X", f"CODEX_CK_SCOPE_{token}", "{}"),
            ("L", "A", "X", "{}"),
            ("L", "U", f"CODEX_CK_JSON_{token}", "not-json"),
        )
        for preference_type, scope_type, key, document in invalid_rows:
            with pytest.raises(oracledb.DatabaseError, match="ORA-02290"):
                cursor.execute(
                    """
                    INSERT INTO interface_preferencia_auditoria (
                        nr_sequencia,
                        ie_tipo_preferencia,
                        ie_tipo_escopo,
                        ds_chave_escopo,
                        ds_preferencia,
                        nm_usuario_criacao,
                        nm_usuario_atualizacao,
                        dt_criacao,
                        dt_atualizacao
                    ) VALUES (
                        :sequence,
                        :preference_type,
                        :scope_type,
                        :scope_key,
                        TO_CLOB(:preference),
                        'codex_constraint_test',
                        'codex_constraint_test',
                        SYSDATE,
                        SYSDATE
                    )
                    """,
                    sequence=-(uuid.uuid4().int % 999_999_999 + 1),
                    preference_type=preference_type,
                    scope_type=scope_type,
                    scope_key=key,
                    preference=document,
                )

        with pytest.raises(oracledb.DatabaseError, match="ORA-02290"):
            cursor.execute(
                """
                INSERT INTO interface_preferencia_auditoria (
                    nr_sequencia,
                    ie_contexto,
                    ie_tipo_preferencia,
                    ie_tipo_escopo,
                    ds_chave_escopo,
                    ds_preferencia,
                    nm_usuario_criacao,
                    nm_usuario_atualizacao,
                    dt_criacao,
                    dt_atualizacao
                ) VALUES (
                    :sequence,
                    'X',
                    'L',
                    'U',
                    :scope_key,
                    TO_CLOB('{}'),
                    'codex_context_test',
                    'codex_context_test',
                    SYSDATE,
                    SYSDATE
                )
                """,
                sequence=-(uuid.uuid4().int % 999_999_999 + 1),
                scope_key=f"CODEX_CK_CONTEXT_{token}",
            )
    finally:
        cursor.close()
        connection.rollback()
        connection.close()
