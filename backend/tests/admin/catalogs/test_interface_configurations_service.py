import oracledb
import pytest

from app.services.admin.catalogs import interface_configurations as service


class FakeResultCursor:
    def __init__(self, row=None, rows=None):
        self.rows = rows if rows is not None else ([row] if row is not None else [])
        self.closed = False

    def fetchone(self):
        return self.rows[0] if self.rows else None

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeVariable:
    def __init__(self, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, row=None, rows=None, error=None):
        self.result_cursor = FakeResultCursor(row, rows)
        self.error = error
        self.calls = []
        self.closed = False

    def var(self, _type):
        return FakeVariable(self.result_cursor)

    def callproc(self, name, args):
        self.calls.append((name, args))
        if self.error:
            raise self.error

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor
        self.commits = 0
        self.rollbacks = 0

    def cursor(self):
        return self.cursor_instance

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1


@pytest.mark.parametrize(
    ("row", "expected"),
    [
        (
            [
                ("MOSTRAR_VALORES_AUDITORIA", "S"),
                ("QUANTIDADE_GLOSA_INFORMADA", "GLOSADA"),
            ],
            True,
        ),
        (
            [
                ("MOSTRAR_VALORES_AUDITORIA", "N"),
                ("QUANTIDADE_GLOSA_INFORMADA", "GLOSADA"),
            ],
            False,
        ),
    ],
)
def test_get_interface_configurations_maps_the_package_value(row, expected):
    cursor = FakeCursor(rows=row)
    connection = FakeConnection(cursor)

    assert service.get_interface_configurations(connection) == {
        "showAuditValues": expected,
        "discountQuantityInput": "discounted",
        "defaultReleaseMotiveId": "",
        "defaultGlosaMotiveId": "",
        "defaultSecondConsultationGlosaMotiveId": "",
        "defaultSecondConsultationReleaseMotiveId": "",
        "honorariaExpenseTypeId": "",
        "showProfileSwitcher": True,
    }
    assert cursor.calls[0][0] == "INTERFACE_CONFIGURACAO_PCK.OBTER"
    assert cursor.result_cursor.closed is True
    assert cursor.closed is True


def test_get_interface_configurations_defaults_to_visible_when_package_returns_no_row():
    cursor = FakeCursor()

    assert service.get_interface_configurations(FakeConnection(cursor)) == {
        "showAuditValues": True,
        "discountQuantityInput": "released",
        "defaultReleaseMotiveId": "",
        "defaultGlosaMotiveId": "",
        "defaultSecondConsultationGlosaMotiveId": "",
        "defaultSecondConsultationReleaseMotiveId": "",
        "honorariaExpenseTypeId": "",
        "showProfileSwitcher": True,
    }
    assert cursor.result_cursor.closed is True


def test_get_interface_configurations_maps_released_quantity_mode():
    cursor = FakeCursor(
        rows=[
            ("MOSTRAR_VALORES_AUDITORIA", "N"),
            ("QUANTIDADE_GLOSA_INFORMADA", "LIBERADA"),
        ]
    )

    assert service.get_interface_configurations(FakeConnection(cursor)) == {
        "showAuditValues": False,
        "discountQuantityInput": "released",
        "defaultReleaseMotiveId": "",
        "defaultGlosaMotiveId": "",
        "defaultSecondConsultationGlosaMotiveId": "",
        "defaultSecondConsultationReleaseMotiveId": "",
        "honorariaExpenseTypeId": "",
        "showProfileSwitcher": True,
    }


def test_get_interface_configurations_ignores_legacy_role_mode_and_maps_hidden_switcher():
    cursor = FakeCursor(
        rows=[("PAPEL_DEFINIDO_POR", "USUARIO"), ("MOSTRAR_TROCA_PERFIL", "N")]
    )

    assert service.get_interface_configurations(FakeConnection(cursor)) == {
        "showAuditValues": True,
        "discountQuantityInput": "released",
        "defaultReleaseMotiveId": "",
        "defaultGlosaMotiveId": "",
        "defaultSecondConsultationGlosaMotiveId": "",
        "defaultSecondConsultationReleaseMotiveId": "",
        "honorariaExpenseTypeId": "",
        "showProfileSwitcher": False,
    }


@pytest.mark.parametrize(("enabled", "stored"), [(True, "S"), (False, "N")])
def test_save_show_audit_values_persists_normalized_user_and_commits(enabled, stored):
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    assert service.save_show_audit_values(connection, enabled, "  t3590 ") == {
        "showAuditValues": enabled
    }
    assert cursor.calls == [
        (
            "INTERFACE_CONFIGURACAO_PCK.SALVAR",
            ["MOSTRAR_VALORES_AUDITORIA", stored, "T3590"],
        )
    ]
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert cursor.closed is True


@pytest.mark.parametrize(
    ("mode", "stored"), [("discounted", "GLOSADA"), ("released", "LIBERADA")]
)
def test_save_discount_quantity_input_persists_mode_and_commits(mode, stored):
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    assert service.save_discount_quantity_input(connection, mode, "  t3590 ") == {
        "discountQuantityInput": mode
    }
    assert cursor.calls == [
        (
            "INTERFACE_CONFIGURACAO_PCK.SALVAR",
            ["QUANTIDADE_GLOSA_INFORMADA", stored, "T3590"],
        )
    ]
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert cursor.closed is True


def test_save_discount_quantity_input_rejects_unknown_mode_without_opening_cursor():
    connection = FakeConnection(FakeCursor())

    with pytest.raises(
        ValueError, match="Escolha quantidade glosada ou quantidade liberada"
    ):
        service.save_discount_quantity_input(connection, "invalid", "T3590")

    assert connection.cursor_instance.calls == []
    assert connection.commits == 0
    assert connection.rollbacks == 0


@pytest.mark.parametrize(("enabled", "stored"), [(True, "S"), (False, "N")])
def test_save_show_profile_switcher_persists_boolean_as_tasy_flag(enabled, stored):
    connection = FakeConnection(FakeCursor())

    assert service.save_show_profile_switcher(connection, enabled, " gestor ") == {
        "showProfileSwitcher": enabled
    }
    assert connection.cursor_instance.calls[0] == (
        "INTERFACE_CONFIGURACAO_PCK.SALVAR",
        ["MOSTRAR_TROCA_PERFIL", stored, "GESTOR"],
    )
    assert connection.commits == 1


@pytest.mark.parametrize(
    ("save", "code", "field"),
    [
        (
            service.save_default_release_motive,
            "MOTIVO_PADRAO_LIBERACAO_ITEM",
            "defaultReleaseMotiveId",
        ),
        (
            service.save_default_glosa_motive,
            "MOTIVO_PADRAO_GLOSA_ITEM",
            "defaultGlosaMotiveId",
        ),
    ],
)
def test_save_default_motive_persists_positive_sequence(save, code, field):
    connection = FakeConnection(FakeCursor())

    assert save(connection, 123, " t3590 ") == {field: "123"}
    assert connection.cursor_instance.calls == [
        ("INTERFACE_CONFIGURACAO_PCK.SALVAR", [code, "123", "T3590"])
    ]
    assert connection.commits == 1


@pytest.mark.parametrize(
    "save", [service.save_default_release_motive, service.save_default_glosa_motive]
)
def test_save_default_motive_rejects_nonpositive_sequence_without_opening_cursor(save):
    connection = FakeConnection(FakeCursor())

    with pytest.raises(ValueError, match="Selecione um motivo padrão"):
        save(connection, 0, "T3590")

    assert connection.cursor_instance.calls == []
    assert connection.commits == 0
    assert connection.rollbacks == 0


def test_get_honoraria_revenue_groups_maps_sequence_and_trimmed_description():
    cursor = FakeCursor(rows=[(62, "  Honorários médicos  "), (73, None)])
    connection = FakeConnection(cursor)

    assert service.get_honoraria_revenue_groups(connection) == [
        {"id": "62", "description": "Honorários médicos"},
        {"id": "73", "description": ""},
    ]
    assert cursor.calls[0][0] == "INTERFACE_CONFIGURACAO_PCK.OBTER_GRUPOS_RECEITA"
    assert cursor.result_cursor.closed
    assert cursor.closed


def test_save_honoraria_expense_type_persists_revenue_group_sequence():
    connection = FakeConnection(FakeCursor())

    assert service.save_honoraria_expense_type(connection, 62, " t3590 ") == {
        "honorariaExpenseTypeId": "62"
    }
    assert connection.cursor_instance.calls == [
        (
            "INTERFACE_CONFIGURACAO_PCK.SALVAR",
            ["GRUPO_RECEITA_HONORARIOS", "62", "T3590"],
        )
    ]
    assert connection.commits == 1


def test_save_honoraria_expense_type_rejects_nonpositive_group_without_opening_cursor():
    connection = FakeConnection(FakeCursor())

    with pytest.raises(ValueError, match="Selecione um grupo de receita válido"):
        service.save_honoraria_expense_type(connection, -1, "T3590")

    assert connection.cursor_instance.calls == []
    assert connection.commits == 0
    assert connection.rollbacks == 0


@pytest.mark.parametrize(
    ("oracle_message", "expected_message"),
    [
        ("ORA-20201: Configuração não permitida.", "Configuração não permitida."),
        ("ORA-20202: Informe S ou N.", "Valor inválido para a configuração."),
        ("ORA-20203: Usuário inválido.", "Usuário de atualização inválido."),
    ],
)
def test_save_translates_configuration_business_errors_and_rolls_back(
    oracle_message, expected_message
):
    cursor = FakeCursor(error=oracledb.DatabaseError(oracle_message))
    connection = FakeConnection(cursor)

    with pytest.raises(ValueError, match=expected_message):
        service.save_show_audit_values(connection, True, "T3590")

    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert cursor.closed is True


def test_save_rolls_back_and_propagates_unexpected_oracle_errors():
    error = oracledb.DatabaseError("ORA-00942: tabela inexistente")
    cursor = FakeCursor(error=error)
    connection = FakeConnection(cursor)

    with pytest.raises(oracledb.DatabaseError):
        service.save_show_audit_values(connection, True, "T3590")

    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert cursor.closed is True


def test_save_rolls_back_and_propagates_unexpected_runtime_errors():
    error = RuntimeError("Falha inesperada")
    cursor = FakeCursor(error=error)
    connection = FakeConnection(cursor)

    with pytest.raises(RuntimeError, match="Falha inesperada"):
        service.save_show_audit_values(connection, True, "T3590")

    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert cursor.closed is True
