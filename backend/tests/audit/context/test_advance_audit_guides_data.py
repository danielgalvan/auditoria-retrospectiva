from datetime import datetime

from app.services.audit.context import audit_authorizations_data as service


class FakeResultCursor:
    def __init__(self, columns, rows):
        self.description = [(column,) for column in columns]
        self.rows = list(rows)
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeVariable:
    def __init__(self):
        self.value = None

    def getvalue(self):
        return self.value


class CallCursor:
    def __init__(self, outputs):
        self.outputs = iter(outputs)
        self.calls = []
        self.closed = False

    def var(self, _):
        return FakeVariable()

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        for parameter in parameters[1:]:
            parameter.value = next(self.outputs)

    def close(self):
        self.closed = True


class StatusCursor:
    def __init__(self, rows):
        self.result = FakeResultCursor(
            [
                "NR_SEQ_GUIA",
                "NR_SEQ_AUDITORIA",
                "NR_SEQ_AUD_ITEM",
                "NR_SEQ_PROC_ORIGEM",
                "NR_SEQ_MAT_ORIGEM",
                "NR_SEQ_GLOSA",
                "NR_SEQ_OCORRENCIA_BENEF",
                "IE_STATUS",
            ],
            rows,
        )
        self.calls = []
        self.closed = False

    def var(self, _):
        return FakeVariable()

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        parameters[-1].value = self.result

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, *cursors):
        self.cursors = list(cursors)

    def cursor(self):
        return self.cursors.pop(0)


def test_returns_empty_advance_data_without_a_beneficiary(monkeypatch):
    monkeypatch.setattr(service, "get_beneficiary_data", lambda *_: None)
    connection = FakeConnection()

    assert service.get_advance_audit_guides(connection, 3702, 801) == {
        "guides": [],
        "items": [],
        "occurrences": [],
    }
    assert connection.cursors == []


def test_maps_guides_items_and_links_occurrences_to_latest_active_audit(monkeypatch):
    monkeypatch.setattr(
        service,
        "get_beneficiary_data",
        lambda *_: {"codBeneficiario": 2708746},
    )
    guide_cursor = FakeResultCursor(
        [
            "NR_SEQUENCIA",
            "CD_GUIA",
            "CD_GUIA_PRESTADOR",
            "IE_TIPO_GUIA",
            "DT_SOLICITACAO",
            "DT_AUTORIZACAO",
            "DT_EMISSAO",
            "DT_VALIDADE_SENHA",
            "NM_PRESTADOR_SOLICITANTE",
            "IE_STATUS",
        ],
        [
            (
                291,
                "4501",
                "PREST-9",
                "P",
                datetime(2026, 10, 22, 16, 9),
                None,
                datetime(2026, 10, 21),
                None,
                " Prestador X ",
                "2",
            )
        ],
    )
    item_cursor = FakeResultCursor(
        [
            "NR_SEQ_GUIA",
            "NR_SEQUENCIA",
            "IE_TIPO_ITEM",
            "CD_TABELA",
            "CD_ITEM",
            "DS_ITEM",
            "CATEGORIA",
            "QT_SOLICITADA",
            "QT_AUTORIZADA",
            "DT_LIBERACAO",
            "NM_USUARIO_LIBERACAO",
            "IE_STATUS",
            "NR_SEQ_ITEM_ORIGEM",
            "IE_ORIGEM_ITEM",
        ],
        [
            (
                291,
                45,
                "PROCEDIMENTO",
                "22",
                "40402045",
                "Procedimento",
                "Procedimentos",
                3,
                0,
                None,
                None,
                "A",
                45,
                "PROCEDIMENTO",
            ),
            (
                291,
                48,
                "MATERIAL",
                "19",
                "90537041",
                "Keytruda",
                "Medicamentos",
                4,
                1,
                datetime(2026, 10, 23),
                "T3590",
                "P",
                48,
                "MATERIAL",
            ),
        ],
    )
    occurrence_cursor = FakeResultCursor(
        [
            "NR_SEQ_GUIA",
            "NR_SEQUENCIA",
            "IE_TIPO",
            "NR_CODIGO",
            "DS_DESCRICAO_GLOSA_OCOR",
            "DS_GRUPO",
            "DS_OBSERVACAO",
            "DS_ORIGEM_GLOSA",
            "NR_REGRA_OCOR",
            "DS_MSG_EXTERNA",
            "IE_VINCULO",
            "NR_SEQ_PROC",
            "NR_SEQ_MAT",
        ],
        [
            (
                291,
                1707,
                "G",
                1602,
                "Material inválido",
                "Grupo A",
                "Rever",
                "Auditoria",
                53,
                "Mensagem",
                "G",
                45,
                None,
            ),
            (
                291,
                89,
                "O",
                "AUT0042",
                "Atendimento incompatível",
                "Grupo B",
                None,
                None,
                None,
                None,
                "O",
                None,
                48,
            ),
            (
                291,
                900,
                "O",
                "GUIA",
                "Alerta da guia",
                None,
                None,
                None,
                None,
                None,
                None,
                None,
                None,
            ),
        ],
    )
    call_cursor = CallCursor([guide_cursor, item_cursor, occurrence_cursor])
    status_cursor = StatusCursor(
        [
            (291, 10, 70, 45, None, 1707, None, "N"),
            (291, 10, 71, None, 48, None, 89, "L"),
            (291, 10, 72, None, None, None, None, None),
        ]
    )
    connection = FakeConnection(call_cursor, status_cursor)

    result = service.get_advance_audit_guides(connection, 3702, 801)

    assert result["guides"] == [
        {
            "sequence": "291",
            "guideNumber": "4501",
            "providerGuideNumber": "PREST-9",
            "guideType": "P",
            "requestedAt": "2026-10-22T16:09:00",
            "authorizedAt": None,
            "issuedAt": "2026-10-21T00:00:00",
            "passwordExpiresAt": None,
            "provider": "Prestador X",
            "status": "2",
        }
    ]
    assert result["items"][0]["auditSequence"] == "10"
    assert result["items"][0]["auditItemSequence"] == "70"
    assert result["items"][0]["occurrences"][0]["analysisStatus"] == "N"
    assert result["items"][0]["occurrences"][0]["canChangeStatus"] is True
    assert result["items"][1]["occurrences"][0]["analysisStatus"] == "L"
    assert result["items"][1]["occurrences"][0]["canChangeStatus"] is True
    assert result["occurrences"][2]["canChangeStatus"] is False
    assert call_cursor.calls[0][0].endswith("OBTER_AUDITORIA_ANTECIPADA")
    assert call_cursor.calls[0][1][0] == 2708746
    assert status_cursor.calls[0][0].endswith("OBTER_STATUS_AUDITORIA_GUIA")
    assert status_cursor.calls[0][1][0] == 2708746
    assert all(
        cursor.closed
        for cursor in (
            guide_cursor,
            item_cursor,
            occurrence_cursor,
            call_cursor,
            status_cursor,
            status_cursor.result,
        )
    )


def test_skips_active_audit_lookup_when_no_items_or_occurrences(monkeypatch):
    monkeypatch.setattr(
        service,
        "get_beneficiary_data",
        lambda *_: {"codBeneficiario": 2708746},
    )
    guides = FakeResultCursor(["NR_SEQUENCIA"], [])
    items = FakeResultCursor(["NR_SEQ_GUIA"], [])
    occurrences = FakeResultCursor(["NR_SEQ_GUIA"], [])
    call_cursor = CallCursor([guides, items, occurrences])
    connection = FakeConnection(call_cursor)

    result = service.get_advance_audit_guides(connection, 3702, 801)

    assert result == {"guides": [], "items": [], "occurrences": []}
    assert call_cursor.closed
    assert guides.closed and items.closed and occurrences.closed
