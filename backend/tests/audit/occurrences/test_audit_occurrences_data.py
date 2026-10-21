from app.services.audit.occurrences.audit_occurrences_data import (
    activate_audit_occurrences,
    get_audit_occurrences,
    get_audit_occurrence_observation,
    gloss_audit_occurrence,
    release_audit_occurrence,
    update_audit_occurrence_status,
)


class FakeCursor:
    def __init__(self, rows=None):
        self.rows = rows or []
        self.procedure = None
        self.parameters = None
        self.closed = False

    def callproc(self, procedure, parameters):
        self.procedure = procedure
        self.parameters = parameters
        if procedure.endswith("OBTER_OCORRENCIAS"):
            parameters[-1].value = self
        elif procedure.endswith("OBTER_OBSERVACAO_GLOSA_OCORRENCIA"):
            parameters[-1].value = self
        elif procedure.endswith("LIBERAR_OCORRENCIA"):
            parameters[6].setvalue(0, 2702)

    def var(self, _):
        self.value = None
        return self

    def getvalue(self):
        return self.value

    def setvalue(self, _position, value):
        self.value = value

    def execute(self, sql, parameters):
        self.sql = sql
        self.parameters = parameters

    def fetchall(self):
        return self.rows

    def fetchone(self):
        return self.rows[0] if self.rows else None

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self._cursor = cursor

    def cursor(self):
        return self._cursor


def test_activate_occurrences_uses_account_context_and_the_glosa_package():
    cursor = FakeCursor()

    activate_audit_occurrences(FakeConnection(cursor), 1726, 1992, 61, "t3590")

    assert cursor.procedure == "INTERFACE_AUDITORIA_GLOSAS_PCK.ATIVAR_OCORRENCIAS"
    assert cursor.parameters == [1726, 1992, 61, None, None, None, None, "t3590"]
    assert cursor.closed is True


def test_activate_occurrences_preserves_parent_procedure_and_participant():
    cursor = FakeCursor()

    activate_audit_occurrences(
        FakeConnection(cursor), 1726, 1992, 61, "t3590", 62442, None, 990
    )

    assert cursor.parameters == [1726, 1992, 61, 62442, None, 990, None, "t3590"]
    assert cursor.closed is True


def test_get_occurrences_reads_status_and_description_for_selected_account():
    cursor = FakeCursor(
        [(81, "A", "Pendente de análise", "Guia inválida", "Glosa", "1401")]
    )

    result = get_audit_occurrences(FakeConnection(cursor), 1726, 1992)

    assert result == [
        {
            "id": "81",
            "active": True,
            "status": "Pendente de análise",
            "description": "Guia inválida",
            "type": "Glosa",
            "code": "1401",
            "procedureAccountId": None,
            "materialAccountId": None,
            "procedureParticipantId": None,
        }
    ]
    assert cursor.procedure.endswith("OBTER_OCORRENCIAS")
    assert cursor.closed is True


def test_get_occurrence_observation_reads_both_texts_from_selected_glosa_occurrence():
    cursor = FakeCursor([("Observação da glosa", "Documento do cliente")])

    result = get_audit_occurrence_observation(FakeConnection(cursor), 1726, 1992, 58914)

    assert result == {
        "observation": "Observação da glosa",
        "clientDocumentation": "Documento do cliente",
    }
    assert cursor.procedure == (
        "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_OBSERVACAO_GLOSA_OCORRENCIA"
    )
    assert cursor.parameters[:3] == [1726, 1992, 58914]
    assert cursor.closed is True


def test_get_occurrence_observation_returns_none_for_sequence_outside_account():
    cursor = FakeCursor()

    result = get_audit_occurrence_observation(FakeConnection(cursor), 1726, 1992, 58914)

    assert result is None
    assert cursor.closed is True


def test_update_occurrence_status_delegates_activation_to_the_glosa_package():
    cursor = FakeCursor()

    update_audit_occurrence_status(FakeConnection(cursor), 81, False, "t3590", 1726)

    assert cursor.procedure == "INTERFACE_AUDITORIA_GLOSAS_PCK.ALTERAR_SITUACAO_OCORRENCIA"
    assert cursor.parameters == [81, "N", "t3590", 1726]
    assert cursor.closed is True


def test_gloss_occurrence_sends_the_complete_item_context_to_oracle():
    cursor = FakeCursor()

    gloss_audit_occurrence(
        FakeConnection(cursor),
        1726,
        1992,
        61,
        81,
        14,
        "Parecer da auditoria",
        62442,
        71003,
        990,
        1,
        "t3590",
    )

    assert cursor.procedure == "INTERFACE_AUDITORIA_GLOSAS_PCK.GLOSAR_OCORRENCIA"
    assert cursor.parameters == [
        1726,
        1992,
        61,
        81,
        14,
        "Parecer da auditoria",
        62442,
        71003,
        990,
        1,
        "t3590",
    ]
    assert cursor.closed is True


def test_release_occurrence_sends_context_and_returns_updated_transaction():
    cursor = FakeCursor()

    transaction = release_audit_occurrence(
        FakeConnection(cursor),
        1726,
        1992,
        61,
        81,
        14,
        "Liberado após revisão",
        2699,
        62442,
        None,
        990,
        1,
        "t3590",
    )

    assert cursor.procedure == "INTERFACE_AUDITORIA_GLOSAS_PCK.LIBERAR_OCORRENCIA"
    assert cursor.parameters[:6] == [1726, 1992, 61, 81, 14, "Liberado após revisão"]
    assert cursor.parameters[6] is cursor
    assert cursor.parameters[7:] == [62442, None, 990, 1, "t3590"]
    assert transaction == 2702
    assert cursor.closed is True
