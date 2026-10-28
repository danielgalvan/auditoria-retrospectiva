from app.services.audit import occurrence_protocol_items as service


def test_protocol_index_loads_children_and_attachment_metadata(monkeypatch):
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
        service, "get_occurrence_protocol_information_index", lambda _connection: {}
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
            "displayInformation": [],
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


def test_duplicate_check_matches_item_type_and_code_and_material_identity(monkeypatch):
    connection = object()
    target = {"sequence": 2, "code": "PROTO-2", "description": "Novo protocolo"}
    existing = {
        "sequence": 1,
        "code": "PROTO-1",
        "description": "Protocolo cadastrado",
    }
    target_item = {
        "type": "M",
        "materialCode": " 55001 ",
        "materialDescription": "Material alvo",
        "structureCode": "10",
        "materialSequence": "100",
    }
    existing_item_same = {
        "type": "M",
        "materialCode": "55001",
        "materialDescription": "Material já cadastrado",
        "structureCode": "10",
        "materialSequence": "100",
    }
    existing_item_other_structure = {
        **existing_item_same,
        "structureCode": "11",
    }
    loaded = {
        2: {**target, "rules": [{"filters": [{"items": [target_item]}]}]},
        1: {
            **existing,
            "rules": [
                {
                    "filters": [
                        {"items": [existing_item_same, existing_item_other_structure]}
                    ]
                }
            ],
        },
    }
    monkeypatch.setattr(
        service,
        "get_occurrence_catalog",
        lambda _connection: [
            {**target, "occurrenceType": "A"},
            {**existing, "occurrenceType": "P"},
        ],
    )
    monkeypatch.setattr(
        service,
        "_load_occurrences",
        lambda _connection, entries: [loaded[entry["sequence"]] for entry in entries],
    )

    duplicates = service.get_protocol_item_duplicates(connection, 2)

    assert duplicates == [
        {
            "sequence": 1,
            "code": "PROTO-1",
            "description": "Protocolo cadastrado",
            "items": [
                {
                    "type": "M",
                    "code": "55001",
                    "description": "Material alvo",
                }
            ],
        }
    ]


def test_duplicate_check_ignores_different_type_code_and_material_identity(monkeypatch):
    target = {"sequence": 2, "code": "PROTO-2", "description": "Novo protocolo"}
    existing = {"sequence": 1, "code": "PROTO-1", "description": "Protocolo cadastrado"}
    target_item = {
        "type": "M",
        "materialCode": "55001",
        "structureCode": "10",
        "materialSequence": "100",
    }
    existing_items = [
        {"type": "P", "procedureCode": "55001"},
        {"type": "M", "materialCode": "55002"},
        {
            "type": "M",
            "materialCode": "55001",
            "structureCode": "11",
            "materialSequence": "100",
        },
        {
            "type": "M",
            "materialCode": "55001",
            "structureCode": "10",
            "materialSequence": "101",
        },
    ]
    loaded = {
        2: {**target, "rules": [{"filters": [{"items": [target_item]}]}]},
        1: {**existing, "rules": [{"filters": [{"items": existing_items}]}]},
    }
    monkeypatch.setattr(
        service,
        "get_occurrence_catalog",
        lambda _connection: [
            {**target, "occurrenceType": "A"},
            {**existing, "occurrenceType": "P"},
        ],
    )
    monkeypatch.setattr(
        service,
        "_load_occurrences",
        lambda _connection, entries: [loaded[entry["sequence"]] for entry in entries],
    )

    assert service.get_protocol_item_duplicates(object(), 2) == []


def test_duplicate_check_reports_unknown_occurrence(monkeypatch):
    monkeypatch.setattr(service, "get_occurrence_catalog", lambda _connection: [])

    try:
        service.get_protocol_item_duplicates(object(), 404)
    except LookupError as error:
        assert str(error) == "A ocorrência ativa não foi encontrada no Tasy."
    else:
        raise AssertionError("A ocorrência inexistente deveria ser rejeitada.")
