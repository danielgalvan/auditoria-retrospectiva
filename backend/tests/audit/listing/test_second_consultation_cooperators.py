import json
from hashlib import sha256

from app.services.audit.listing.second_consultation_cooperators import (
    enrich_account_cooperators,
)


class Variable:
    def __init__(self):
        self.value = None

    def setvalue(self, _position, value):
        self.value = value

    def getvalue(self):
        return self.value


class ResultCursor:
    def __init__(self, rows):
        self.rows = rows
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class Cursor:
    def __init__(self, rows):
        self.rows = rows
        self.parameters = None
        self.procedure_name = None
        self.result_cursor = None
        self.closed = False

    def var(self, _type):
        return Variable()

    def callproc(self, name, parameters):
        self.procedure_name = name
        self.parameters = parameters
        self.result_cursor = ResultCursor(self.rows)
        parameters[-1].setvalue(0, self.result_cursor)

    def close(self):
        self.closed = True


class Connection:
    def __init__(self, rows):
        self.value = Cursor(rows)

    def cursor(self):
        return self.value


def test_cooperators_follow_selected_accounts_and_do_not_invent_ambiguous_names():
    connection = Connection(
        [
            (
                1,
                "G-1",
                "identified",
                sha256(b"F:1").hexdigest(),
                "Dra. A",
                "Beneficiário A",
            ),
            (
                1,
                "G-1",
                "identified",
                sha256(b"F:1").hexdigest(),
                "Dra. A",
                "Beneficiário A",
            ),
            (2, "G-2", "ambiguous", None, None, "Beneficiário B"),
            (3, "G-3", "not_found", None, None, None),
            (4, "G-4", "not_found", None, None, None),
            (5, "G-5", "ambiguous", None, None, None),
        ]
    )
    audits = [
        {
            "selectedGuides": [
                {"accountNumbers": ["1", "2"]},
                {"accountNumbers": ["3", "4", "5"]},
            ],
            "unselectedGuides": [{"accountNumbers": ["6"]}],
        }
    ]

    enrich_account_cooperators(connection, audits)

    assert connection.value.procedure_name == (
        "INTERFACE_AUDITORIA_PRESTADOR_PCK.OBTER_COOPERADOS_POR_CONTAS"
    )
    assert json.loads(connection.value.parameters[0]) == [1, 2, 3, 4, 5]
    assert audits[0]["accountCooperators"] == [
        {
            "accountNumber": "1",
            "cooperatorStatus": "identified",
            "cooperatorKey": sha256(b"F:1").hexdigest(),
            "cooperatorName": "Dra. A",
            "beneficiaryName": "Beneficiário A",
        },
        {
            "accountNumber": "2",
            "cooperatorStatus": "ambiguous",
            "cooperatorKey": "",
            "cooperatorName": "",
            "beneficiaryName": "Beneficiário B",
        },
        {
            "accountNumber": "3",
            "cooperatorStatus": "not_found",
            "cooperatorKey": "",
            "cooperatorName": "",
            "beneficiaryName": "",
        },
        {
            "accountNumber": "4",
            "cooperatorStatus": "not_found",
            "cooperatorKey": "",
            "cooperatorName": "",
            "beneficiaryName": "",
        },
        {
            "accountNumber": "5",
            "cooperatorStatus": "ambiguous",
            "cooperatorKey": "",
            "cooperatorName": "",
            "beneficiaryName": "",
        },
    ]
    assert connection.value.result_cursor.closed
    assert connection.value.closed


def test_cooperators_without_selected_accounts_do_not_query_database():
    connection = Connection([])
    enrich_account_cooperators(connection, [{"selectedGuides": []}])
    assert connection.value.parameters is None
