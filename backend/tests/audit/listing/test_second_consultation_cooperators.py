import json
from hashlib import sha256

from app.services.audit.listing.second_consultation_cooperators import enrich_account_cooperators


class Cursor:
    def __init__(self, rows):
        self.rows = rows
        self.parameters = []
        self.closed = False

    def execute(self, query, parameters):
        assert "pls_cooperado" in query.lower()
        assert "conta.nr_seq_prestador_exec" in query.lower()
        self.parameters.append(parameters)

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class Connection:
    def __init__(self, rows):
        self.value = Cursor(rows)

    def cursor(self):
        return self.value


def test_cooperators_follow_selected_accounts_and_do_not_invent_ambiguous_names():
    connection = Connection([
        (1, "Dra. A", "F:1", "Beneficiário A"), (1, "Dra. A", "F:1", "Beneficiário A"),
        (2, "Dr. B", "F:2", "Beneficiário B"), (2, "Clínica B", "J:2", "Beneficiário B"),
        (3, None, None, None), (4, None, "F:4", None),
        (5, "Dra. C", "F:5", None), (5, "Outro nome", "F:5", None),
    ])
    audits = [{"selectedGuides": [
        {"accountNumbers": ["1", "2"]}, {"accountNumbers": ["3", "4", "5"]},
    ], "unselectedGuides": [{"accountNumbers": ["6"]}]}]

    enrich_account_cooperators(connection, audits)

    assert json.loads(connection.value.parameters[0]["account_ids"]) == [1, 2, 3, 4, 5]
    assert audits[0]["accountCooperators"] == [
        {"accountNumber": "1", "cooperatorStatus": "identified", "cooperatorKey": sha256(b"F:1").hexdigest(), "cooperatorName": "Dra. A", "beneficiaryName": "Beneficiário A"},
        {"accountNumber": "2", "cooperatorStatus": "ambiguous", "cooperatorKey": None, "cooperatorName": "", "beneficiaryName": "Beneficiário B"},
        {"accountNumber": "3", "cooperatorStatus": "not_found", "cooperatorKey": None, "cooperatorName": "", "beneficiaryName": ""},
        {"accountNumber": "4", "cooperatorStatus": "not_found", "cooperatorKey": None, "cooperatorName": "", "beneficiaryName": ""},
        {"accountNumber": "5", "cooperatorStatus": "ambiguous", "cooperatorKey": None, "cooperatorName": "", "beneficiaryName": ""},
    ]
    assert connection.value.closed


def test_cooperators_without_selected_accounts_do_not_query_database():
    connection = Connection([])
    enrich_account_cooperators(connection, [{"selectedGuides": []}])
    assert connection.value.parameters == []
