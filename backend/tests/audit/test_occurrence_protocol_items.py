import oracledb

from app.services.audit import occurrence_protocol_items as service


class FakeCursor:
    def __init__(self, rows=None, error=None):
        self.rows = rows or []
        self.error = error
        self.closed = False
        self.call = None

    def var(self, _type):
        return FakeVariable()

    def callproc(self, name, arguments):
        self.call = (name, arguments[0])
        if self.error:
            raise self.error
        arguments[1].setvalue(FakeResultCursor(self.rows))

    def close(self):
        self.closed = True


class FakeVariable:
    def setvalue(self, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeResultCursor:
    def __init__(self, rows):
        self.rows = rows

    def fetchall(self):
        return self.rows

    def close(self):
        pass


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor

    def cursor(self):
        return self.fake_cursor


def test_protocol_index_loads_children_and_attachments(monkeypatch):
    connection = object()
    occurrence = {
        "sequence": 12,
        "code": "PROTO-12",
        "description": "Protocolo",
        "occurrenceType": "P",
    }
    loaded = {**occurrence, "rules": []}
    monkeypatch.setattr(
        service, "get_occurrence_catalog", lambda _connection: [occurrence]
    )
    monkeypatch.setattr(
        service, "_load_occurrences", lambda _connection, entries: [loaded]
    )
    monkeypatch.setattr(
        service,
        "get_occurrence_attachments",
        lambda _connection, sequence: [{"sequence": 80, "attachedAt": "2026-10-10"}],
    )

    result = service.get_protocol_occurrence_item_index(connection)

    assert result == [
        {
            **loaded,
            "attachments": [{"sequence": 80, "attachedAt": "2026-10-10"}],
        }
    ]


def test_load_occurrences_builds_rules_filters_and_items(monkeypatch):
    connection = object()
    occurrence = {"sequence": 12, "code": "PROTO-12"}
    calls = []
    monkeypatch.setattr(
        service,
        "get_occurrence_rules",
        lambda _connection, occurrence_sequence: (
            calls.append(("rules", occurrence_sequence))
            or [{"sequence": 20, "name": "Regra"}]
        ),
    )
    monkeypatch.setattr(
        service,
        "get_occurrence_rule_filters",
        lambda _connection, occurrence_sequence, rule_sequence: (
            calls.append(("filters", occurrence_sequence, rule_sequence))
            or [{"sequence": 30, "name": "Filtro"}]
        ),
    )
    monkeypatch.setattr(
        service,
        "get_occurrence_filter_items",
        lambda _connection, occurrence_sequence, rule_sequence, filter_sequence: (
            calls.append(("items", occurrence_sequence, rule_sequence, filter_sequence))
            or [{"type": "P", "procedureCode": "40302571"}]
        ),
    )

    result = service._load_occurrences(connection, [occurrence])

    assert result == [
        {
            **occurrence,
            "rules": [
                {
                    "sequence": 20,
                    "name": "Regra",
                    "filters": [
                        {
                            "sequence": 30,
                            "name": "Filtro",
                            "items": [{"type": "P", "procedureCode": "40302571"}],
                        }
                    ],
                }
            ],
        }
    ]
    assert calls == [("rules", 12), ("filters", 12, 20), ("items", 12, 20, 30)]


def test_duplicate_check_maps_oracle_matches_to_protocol_groups():
    cursor = FakeCursor(
        rows=[
            (1, "PROTO-1", "Protocolo cadastrado", "M", "55001", "Material alvo"),
            (1, "PROTO-1", "Protocolo cadastrado", "P", "40302571", "Procedimento"),
        ]
    )

    duplicates = service.get_protocol_item_duplicates(FakeConnection(cursor), 2)

    assert cursor.call == (
        "INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_DUPLICIDADES_PROTOCOLO",
        2,
    )
    assert cursor.closed
    assert duplicates == [
        {
            "sequence": 1,
            "code": "PROTO-1",
            "description": "Protocolo cadastrado",
            "items": [
                {"type": "M", "code": "55001", "description": "Material alvo"},
                {"type": "P", "code": "40302571", "description": "Procedimento"},
            ],
        }
    ]


def test_duplicate_check_uses_empty_oracle_result():
    cursor = FakeCursor()

    assert service.get_protocol_item_duplicates(FakeConnection(cursor), 2) == []


def test_duplicate_check_reports_unknown_occurrence(monkeypatch):
    cursor = FakeCursor(error=oracledb.DatabaseError("ORA-20303: ocorrência inativa"))

    try:
        service.get_protocol_item_duplicates(FakeConnection(cursor), 404)
    except LookupError as error:
        assert str(error) == "A ocorrência ativa não foi encontrada no Tasy."
    else:
        raise AssertionError("A ocorrência inexistente deveria ser rejeitada.")
