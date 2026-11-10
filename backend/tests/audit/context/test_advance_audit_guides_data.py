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
        for parameter in parameters[2:]:
            parameter.value = next(self.outputs)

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
        "glosas": [],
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
            "DS_STATUS",
            "IE_STATUS",
            "NR_SEQ_ANALISE_DECISAO",
            "DS_USUARIO_DECISAO",
            "IE_FINALIZADA",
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
                "Em análise",
                "1",
                3702,
                " Daniel Galvan ",
                "N",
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
            "DS_USUARIO_LIBERACAO",
            "IE_STATUS",
            "NR_SEQ_ITEM_ORIGEM",
            "IE_ORIGEM_ITEM",
            "DS_JUSTIFICATIVA",
            "NR_SEQ_ANALISE_DECISAO",
            "DS_USUARIO_DECISAO",
            "IE_FINALIZADA",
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
                None,
                None,
                None,
                "N",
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
                " Daniel Galvan ",
                "P",
                48,
                "MATERIAL",
                "Justificativa da liberação",
                3702,
                " Daniel Galvan ",
                "N",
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
    glosa_cursor = FakeResultCursor(
        [
            "NR_SEQ_GUIA",
            "NR_SEQ_ITEM",
            "IE_TIPO_ITEM",
            "NR_SEQ_MOTIVO_TISS",
            "CD_MOTIVO_TISS",
            "DS_MOTIVO_TISS",
            "NR_SEQ_ANALISE_DECISAO",
            "DS_USUARIO_DECISAO",
        ],
        [(291, 48, "M", 8001, "G-01", "Glosa teste", 3702, "Daniel Galvan")],
    )
    call_cursor = CallCursor([guide_cursor, item_cursor, occurrence_cursor, glosa_cursor])
    connection = FakeConnection(call_cursor)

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
            "status": "1",
            "statusLabel": "Em análise",
            "decisionAnalysis": "3702",
            "decisionUser": "Daniel Galvan",
            "decisionFinalized": False,
            "isReadOnly": False,
        }
    ]
    assert result["items"][1]["justification"] == "Justificativa da liberação"
    assert result["items"][1]["decisionAnalysis"] == "3702"
    assert result["items"][1]["decisionUser"] == "Daniel Galvan"
    assert result["items"][1]["decisionFinalized"] is False
    assert result["items"][1]["glosas"] == [
        {
            "guideSequence": "291",
            "itemSequence": "48",
            "sourceType": "MATERIAL",
            "sequence": "8001",
            "code": "G-01",
            "description": "Glosa teste",
            "decisionAnalysis": "3702",
            "decisionUser": "Daniel Galvan",
            "active": True,
        }
    ]
    assert call_cursor.calls[0][0].endswith("OBTER_AUDITORIA_ANTECIPADA")
    assert call_cursor.calls[0][1][:2] == [3702, 2708746]
    assert len(call_cursor.calls[0][1]) == 6
    assert all(
        cursor.closed
        for cursor in (
            guide_cursor,
            item_cursor,
            occurrence_cursor,
            glosa_cursor,
            call_cursor,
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
    glosas = FakeResultCursor(["NR_SEQ_GUIA"], [])
    call_cursor = CallCursor([guides, items, occurrences, glosas])
    connection = FakeConnection(call_cursor)

    result = service.get_advance_audit_guides(connection, 3702, 801)

    assert result == {"guides": [], "items": [], "occurrences": [], "glosas": []}
    assert call_cursor.closed
    assert guides.closed and items.closed and occurrences.closed and glosas.closed
