import pytest

from app.services.audit.workflow.audit_editability import (
    AuditReadOnlyError,
    ensure_audit_editable,
    get_audit_editability,
)


class FakeCursor:
    def __init__(self, row):
        self.row = row
        self.closed = False

    def var(self, _type):
        return FakeVariable()

    def callproc(self, name, parameters):
        self.procedure_name = name
        result = parameters[-1]
        status = self.row[0] if self.row else ""
        status_code = self.row[1] if len(self.row) > 1 else ""
        responsible = self.row[4] if len(self.row) > 4 else ""
        belongs = self.row[7] if len(self.row) > 7 else "N"
        declined = parameters[2] == "N"
        reason = ""
        message = ""
        if status_code in {"A", "P", "G"} or status == "Aguardando auditoria":
            if belongs == "N":
                reason = "USER_NOT_IN_RESPONSIBLE_GROUP"
                message = (
                    "Você não pertence ao grupo responsável por esta análise e não poderá assumi-la ou editá-la."
                    if status == "Aguardando auditoria"
                    else "Você não pertence ao grupo responsável por esta análise e não pode editá-la."
                )
            elif status_code == "A" and responsible and responsible != "t3590":
                reason = "USER_NOT_RESPONSIBLE"
                message = (
                    "Você não é o responsável por esta análise e não pode editá-la."
                )
            elif declined:
                reason = "ANALYSIS_NOT_STARTED"
                message = "A análise não foi iniciada e está disponível somente para consulta."
        read_only = (
            "S"
            if status_code
            in {
                "T",
                "L",
                "AUDITORIA_TECNICA_FINALIZADA",
                "ETAPA_ANTERIOR_AUDITORIA_TECNICA",
            }
            or reason
            else "N"
        )
        requires = (
            "S"
            if (
                status == "Aguardando auditoria"
                or (status_code == "A" and not responsible)
            )
            and belongs == "S"
            else "N"
        )
        is_finalized = (
            "S"
            if status_code in {"T", "L", "AUDITORIA_TECNICA_FINALIZADA"}
            else "N"
        )
        is_responsible = (
            "S"
            if responsible and responsible.upper() == str(parameters[1]).upper()
            else "N"
        )
        technical_group = len(self.row) > 8 and self.row[8] == "S"
        waiting = status_code == "G" or str(status).upper() == "AGUARDANDO AUDITORIA"
        in_audit = status_code == "A" or str(status).upper() == "EM AUDITORIA"
        can_forward = (
            reason == ""
            and (
                (technical_group and belongs == "S" and waiting)
                or (
                    technical_group
                    and belongs == "S"
                    and in_audit
                    and not responsible
                )
                or (is_responsible == "S" and in_audit)
            )
        )
        base_row = self.row[:9] + (None,) * (9 - len(self.row[:9]))
        result.setvalue(
            0,
            FakeResultCursor(
                base_row
                + (
                    read_only,
                    reason,
                    message,
                    requires,
                    is_finalized,
                    is_responsible,
                    "S" if can_forward else "N",
                    "S"
                    if status_code == "A"
                    and is_responsible == "S"
                    and reason == ""
                    else "N",
                    "S" if len(self.row) > 9 and self.row[9] == "S" else "N",
                )
            ),
        )

    def fetchone(self):
        return self.row

    def close(self):
        self.closed = True


class FakeVariable:
    def setvalue(self, _position, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeResultCursor:
    def __init__(self, row):
        self.row = row

    def fetchone(self):
        return self.row

    def close(self):
        pass


class FakeConnection:
    def __init__(self, row):
        self.cursor_instance = FakeCursor(row)

    def cursor(self):
        return self.cursor_instance


def test_finalized_audit_is_read_only():
    connection = FakeConnection(("Atendimento encerrado", "T"))

    assert get_audit_editability(connection, 9812) == {
        "status": "Atendimento encerrado",
        "statusCode": "T",
        "responsibleGroup": None,
        "auditGroupSequence": None,
        "responsibleUsername": "",
        "finalizedGroupSequence": None,
        "finalizedGroupNumber": None,
        "readOnly": True,
        "reasonCode": "",
        "message": "",
        "requiresStartConfirmation": False,
        "isTechnicalGroup": False,
        "isFinalized": True,
        "isResponsible": False,
        "canForward": False,
        "requiresResponsibleChoice": False,
        "isMedicalGroup": False,
    }
    assert connection.cursor_instance.procedure_name == (
        "INTERFACE_AUDITORIA_VISIBILIDADE_PCK.OBTER_EDITABILIDADE"
    )


def test_active_audit_can_be_edited():
    connection = FakeConnection(("Em auditoria",))

    ensure_audit_editable(connection, 9812)


def test_editing_finalized_audit_is_rejected():
    with pytest.raises(AuditReadOnlyError, match="não pode ser editada"):
        ensure_audit_editable(
            FakeConnection(
                ("Auditoria técnica finalizada", "AUDITORIA_TECNICA_FINALIZADA")
            ),
            9812,
        )


def test_editing_before_technical_audit_is_rejected():
    with pytest.raises(AuditReadOnlyError, match="ainda será revisada"):
        ensure_audit_editable(
            FakeConnection(
                (
                    "Em etapa anterior à auditoria técnica",
                    "ETAPA_ANTERIOR_AUDITORIA_TECNICA",
                )
            ),
            9812,
        )


def test_editing_audit_released_for_closing_is_rejected():
    with pytest.raises(AuditReadOnlyError, match="liberada para fechamento"):
        ensure_audit_editable(FakeConnection(("Liberado para fechamento", "L")), 9812)


def test_user_outside_responsible_group_cannot_edit_active_audit():
    connection = FakeConnection(
        ("Em auditoria", "A", 15, 8772, "t9999", None, None, "N")
    )

    editability = get_audit_editability(connection, 9812, "t3590")

    assert editability["readOnly"] is True
    assert editability["reasonCode"] == "USER_NOT_IN_RESPONSIBLE_GROUP"
    assert editability["message"] == (
        "Você não pertence ao grupo responsável por esta análise e não pode editá-la."
    )


def test_group_member_who_is_not_responsible_cannot_edit_active_audit():
    with pytest.raises(AuditReadOnlyError, match="não é o responsável"):
        ensure_audit_editable(
            FakeConnection(("Em auditoria", "A", 15, 8772, "t9999", None, None, "S")),
            9812,
            "t3590",
        )


def test_user_outside_responsible_group_cannot_assume_or_edit_audit_waiting_for_auditor():
    with pytest.raises(AuditReadOnlyError, match="não poderá assumi-la ou editá-la"):
        ensure_audit_editable(
            FakeConnection(
                ("Aguardando auditoria", "P", 15, 8772, "", None, None, "N")
            ),
            9812,
            "t3590",
        )


def test_group_member_must_confirm_starting_audit_waiting_for_auditor():
    editability = get_audit_editability(
        FakeConnection(("Aguardando auditoria", "P", 15, 8772, "", None, None, "S")),
        9812,
        "t3590",
    )

    assert editability["readOnly"] is False
    assert editability["requiresStartConfirmation"] is True


def test_group_member_must_confirm_assuming_active_audit_without_responsible_user():
    editability = get_audit_editability(
        FakeConnection(("Em auditoria", "A", 61, 8772, "", None, None, "S")),
        9855,
        "t3590",
    )

    assert editability["readOnly"] is False
    assert editability["requiresStartConfirmation"] is True


def test_declining_start_keeps_audit_waiting_for_auditor_read_only():
    with pytest.raises(AuditReadOnlyError, match="análise não foi iniciada"):
        ensure_audit_editable(
            FakeConnection(
                ("Aguardando auditoria", "P", 15, 8772, "", None, None, "S")
            ),
            9812,
            "t3590",
            "declined",
        )


def test_responsible_group_member_can_edit_active_audit():
    ensure_audit_editable(
        FakeConnection(("Em auditoria", "A", 15, 8772, "t3590", None, None, "S")),
        9812,
        "t3590",
    )


def test_editability_exposes_finalization_from_a_group_of_current_user():
    editability = get_audit_editability(
        FakeConnection(
            (
                "Auditoria técnica finalizada",
                "AUDITORIA_TECNICA_FINALIZADA",
                None,
                None,
                "",
                8772,
                61,
                "N",
            )
        ),
        9855,
        "t3590",
    )

    assert editability["finalizedGroupSequence"] == 8772
    assert editability["finalizedGroupNumber"] == 61


def test_editability_exposes_whether_the_current_group_is_technical():
    editability = get_audit_editability(
        FakeConnection(
            ("Aguardando auditoria", "G", 61, 8772, "", None, None, "S", "S")
        ),
        9855,
        "t3590",
    )

    assert editability["isTechnicalGroup"] is True


def test_editability_exposes_whether_the_current_group_is_medical():
    editability = get_audit_editability(
        FakeConnection(
            ("Em auditoria", "A", 61, 8772, "t3590", None, None, "S", "S", "S")
        ),
        9855,
        "t3590",
    )

    assert editability["isMedicalGroup"] is True
