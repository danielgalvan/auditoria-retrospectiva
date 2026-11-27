from datetime import datetime
from decimal import Decimal

import pytest

from app.services.admin.catalogs import audit_criteria_data
from app.services.admin.catalogs.audit_criteria_data import (
    get_audit_criteria,
    get_audit_criterion_procedures,
    get_available_audit_criteria,
    get_criterion_finalization_targets,
    save_audit_criterion,
    search_audit_criterion_procedures,
    set_audit_criterion_active,
)


class FakeVariable:
    def __init__(self):
        self.value = None

    def getvalue(self):
        return self.value


class FakeResultCursor:
    def __init__(self, columns, rows):
        self.description = [(column,) for column in columns]
        self.rows = rows
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeCursor:
    def __init__(self, response):
        self.response = response
        self.calls = []
        self.closed = False

    def var(self, _type, **_kwargs):
        return FakeVariable()

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        output = next(
            (parameter for parameter in parameters if isinstance(parameter, FakeVariable)),
            None,
        )
        if output is not None:
            output.value = self.response.get("out_value")
            if "rows" in self.response:
                output.value = FakeResultCursor(
                    self.response.get("columns", []), self.response["rows"]
                )

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, *responses):
        self.responses = list(responses)
        self.cursors = []
        self.commits = 0
        self.rollbacks = 0

    def cursor(self):
        cursor = FakeCursor(self.responses.pop(0) if self.responses else {})
        self.cursors.append(cursor)
        return cursor

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1


def catalog_response(rows):
    return {
        "columns": [
            "nr_sequencia",
            "ds_criterio",
            "ie_tipo_regra",
            "dt_inicio_vigencia",
            "dt_fim_vigencia",
            "ie_tipo_valor",
            "ie_operador",
            "ie_logica_procedimento",
            "vl_minimo",
            "vl_maximo",
            "ie_situacao",
            "ie_vigencia",
        ],
        "rows": rows,
    }


def test_get_audit_criteria_maps_catalog_and_loads_only_procedure_rules():
    procedures = {
        "columns": ["origin", "code", "description", "origin_description"],
        "rows": [("T", " 10101012 ", " Consulta ", " TUSS ")],
    }
    connection = FakeConnection(
        catalog_response(
            [
                (7, "  Critério  ", "P", datetime(2026, 11, 1), None, None, None, "O", None, None, "A", "V"),
                (8, "Valor  ", "V", datetime(2026, 11, 1), None, "C", "LT", None, 100, None, "I", "F"),
            ]
        ),
        procedures,
    )

    result = get_audit_criteria(connection, 1)

    assert result == [
        {
            "sequence": 7,
            "name": "Critério",
            "ruleType": "P",
            "validFrom": "2026-11-01T00:00:00",
            "validTo": None,
            "valueType": None,
            "operator": None,
            "procedureLogic": "O",
            "minimumValue": None,
            "maximumValue": None,
            "active": True,
            "validityStatus": "V",
            "procedures": [
                {
                    "origin": "T",
                    "code": "10101012",
                    "description": "Consulta",
                    "originDescription": "TUSS",
                }
            ],
        },
        {
            "sequence": 8,
            "name": "Valor",
            "ruleType": "V",
            "validFrom": "2026-11-01T00:00:00",
            "validTo": None,
            "valueType": "C",
            "operator": "LT",
            "procedureLogic": None,
            "minimumValue": 100.0,
            "maximumValue": None,
            "active": False,
            "validityStatus": "F",
            "procedures": [],
        },
    ]
    assert [cursor.closed for cursor in connection.cursors] == [True, True]


def test_get_available_audit_criteria_filters_inactive_and_expired_rules():
    connection = FakeConnection(
        catalog_response(
            [
                (1, "Vigente", "V", datetime(2026, 1, 1), None, "C", "LT", None, 100, None, "A", "V"),
                (2, "Inativo", "V", datetime(2026, 1, 1), None, "C", "LT", None, 100, None, "I", "V"),
                (3, "Expirado", "V", datetime(2025, 1, 1), datetime(2025, 12, 31), "C", "LT", None, 100, None, "A", "F"),
            ]
        )
    )

    assert get_available_audit_criteria(connection, 1) == [{"sequence": 1, "name": "Vigente"}]
    assert connection.cursors[0].closed


def test_search_procedures_trims_term_maps_result_and_closes_cursors():
    connection = FakeConnection(
        {
            "columns": ["origin", "code", "description", "origin_description"],
            "rows": [("T", " 10101012 ", " Consulta ", " TUSS ")],
        }
    )

    result = search_audit_criterion_procedures(connection, "  consulta  ")

    assert result == [
        {
            "origin": "T",
            "code": "10101012",
            "description": "Consulta",
            "originDescription": "TUSS",
        }
    ]
    cursor = connection.cursors[0]
    assert cursor.calls[0][0].endswith(".PESQUISAR_PROCEDIMENTOS")
    assert cursor.calls[0][1][0] == "consulta"
    assert cursor.closed and cursor.calls[0][1][-1].value.closed


def test_get_criterion_procedures_maps_catalog_rows():
    connection = FakeConnection(
        {
            "columns": ["origin", "code", "description", "origin_description"],
            "rows": [("T", "10101012", "Consulta", "TUSS")],
        }
    )

    assert get_audit_criterion_procedures(connection, 7) == [
        {
            "origin": "T",
            "code": "10101012",
            "description": "Consulta",
            "originDescription": "TUSS",
        }
    ]
    assert connection.cursors[0].closed
    assert connection.cursors[0].calls[0][0].endswith(".OBTER_PROCEDIMENTOS")


def test_save_criterion_serializes_procedures_and_commits():
    connection = FakeConnection({"out_value": 42})
    payload = {
        "name": "  Pacote X  ",
        "rule_type": "P",
        "valid_from": datetime(2026, 11, 1).date(),
        "procedures": [{"origin": "T", "code": "10101012", "description": "Consulta"}],
    }

    sequence = save_audit_criterion(connection, None, 1, payload, "t3590")

    assert sequence == 42
    assert connection.commits == 1
    assert connection.rollbacks == 0
    name, parameters = connection.cursors[0].calls[0]
    assert name.endswith(".SALVAR")
    assert parameters[:4] == [None, 1, "Pacote X", "P"]
    assert parameters[10] == '[{"origin": "T", "code": "10101012"}]'
    assert parameters[11] == "t3590"
    assert isinstance(parameters[12], FakeVariable)
    assert parameters[13] == "O"
    assert connection.cursors[0].closed


@pytest.mark.parametrize(
    ("oracle_message", "expected_exception"),
    [
        ("ORA-20401: regra inválida", ValueError),
        ("ORA-20405: critério não encontrado", LookupError),
        ("ORA-20000: erro inesperado", audit_criteria_data.oracledb.DatabaseError),
    ],
)
def test_save_criterion_translates_expected_oracle_errors_and_rolls_back(
    monkeypatch, oracle_message, expected_exception
):
    connection = FakeConnection()
    cursor = connection.cursor()
    monkeypatch.setattr(connection, "cursor", lambda: cursor)
    monkeypatch.setattr(
        cursor,
        "callproc",
        lambda *_: (_ for _ in ()).throw(
            audit_criteria_data.oracledb.DatabaseError(oracle_message)
        ),
    )

    with pytest.raises(expected_exception):
        save_audit_criterion(
            connection,
            None,
            1,
            {
                "name": "Regra",
                "rule_type": "P",
                "valid_from": datetime(2026, 11, 1).date(),
                "procedures": [{"origin": "T", "code": "1"}],
            },
            "t3590",
        )

    assert connection.rollbacks == 1
    assert connection.commits == 0
    assert cursor.closed


def test_set_criterion_status_sends_active_flag_and_commits():
    connection = FakeConnection({})

    set_audit_criterion_active(connection, 42, 1, False, "t3590")

    assert connection.cursors[0].calls[0][0].endswith(".DEFINIR_SITUACAO")
    assert connection.cursors[0].calls[0][1] == [42, 1, "I", "t3590"]
    assert connection.commits == 1
    assert connection.cursors[0].closed


def test_set_criterion_status_rolls_back_and_translates_missing_criterion(monkeypatch):
    connection = FakeConnection()
    cursor = connection.cursor()
    monkeypatch.setattr(connection, "cursor", lambda: cursor)
    monkeypatch.setattr(
        cursor,
        "callproc",
        lambda *_: (_ for _ in ()).throw(
            audit_criteria_data.oracledb.DatabaseError(
                "ORA-20405: critério não encontrado"
            )
        ),
    )

    with pytest.raises(ValueError, match="Critério não encontrado"):
        set_audit_criterion_active(connection, 42, 1, False, "t3590")

    assert connection.rollbacks == 1
    assert connection.commits == 0
    assert cursor.closed


def test_finalization_targets_map_dates_groups_and_currency_values():
    row = (
        9885,
        61,
        " Grupo  ",
        "E",
        100,
        datetime(2026, 11, 10),
        "V",
        "C",
        Decimal("200.00"),
        " 10101012 ",
        2,
        "Pendente",
        datetime(2026, 11, 9),
        None,
        datetime(2026, 11, 11),
        None,
        Decimal("300.00"),
        Decimal("200.00"),
        Decimal("0"),
        Decimal("200.00"),
    )
    connection = FakeConnection({"rows": [row]})

    result = get_criterion_finalization_targets(connection, 7, 1, None)

    assert result == [
        {
            "auditNumber": 9885,
            "groupNumber": 61,
            "groupName": "Grupo",
            "groupRole": "E",
            "groupHistorySequence": 100,
            "startedAt": "2026-11-10T00:00:00",
            "criterionType": "V",
            "valueType": "C",
            "criterionValue": 200.0,
            "matchedProcedure": "10101012",
            "matchedProcedureCount": 2,
            "status": "Pendente",
            "receivedDate": "09/11/2026",
            "startDate": "10/11/2026",
            "releaseDate": "11/11/2026",
            "analysisDeadline": "—",
            "presentedValue": "R$ 300,00",
            "calculatedValue": "R$ 200,00",
            "discountedValue": "R$ 0,00",
            "releasedValue": "R$ 200,00",
        }
    ]
    assert connection.cursors[0].closed and connection.cursors[0].calls[0][1][-1].value.closed
