from app.services.account_cid_data import (
    ACCOUNT_CID_SQL,
    CID_SEARCH_SQL,
    DELETE_AUDITED_CID_SQL,
    INSERT_AUDITED_CID_SQL,
    get_account_cid,
    search_cids,
    update_account_audited_cid,
)


class FakeCursor:
    def __init__(self, row, rows=None):
        self.row = row
        self.rows = rows or []
        self.closed = False
        self.rowcount = 1

    def execute(self, sql, parameters):
        self.sql = sql
        self.parameters = parameters

    def fetchone(self):
        return self.row

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, row, rows=None):
        self.cursor_instance = FakeCursor(row, rows)

    def cursor(self):
        return self.cursor_instance

    def commit(self):
        self.committed = True


def test_get_account_cid_returns_provider_and_audited_cid():
    connection = FakeConnection(("Z479", "Seguimento ortopedico nao especificado", "M17 – Gonartrose", None))

    result = get_account_cid(connection, 8355, 9777)

    assert result == {
        "code": "Z479",
        "description": "Seguimento ortopedico nao especificado",
        "display": "Z479 – Seguimento ortopedico nao especificado",
        "auditedCid": "M17 – Gonartrose",
    }
    assert connection.cursor_instance.sql == ACCOUNT_CID_SQL
    assert connection.cursor_instance.parameters == {
        "nr_seq_analise": 8355,
        "nr_seq_conta": 9777,
    }
    assert connection.cursor_instance.closed is True


def test_update_account_audited_cid_inserts_the_selected_cid_for_the_account_and_audit():
    connection = FakeConnection(None)

    result = update_account_audited_cid(connection, 8355, 9777, "M17", "t3590")

    assert result == "M17"
    assert connection.cursor_instance.sql == INSERT_AUDITED_CID_SQL
    assert connection.cursor_instance.parameters == {
        "cd_cid": "M17",
        "nr_seq_conta": 9777,
        "nr_seq_analise": 8355,
        "nm_usuario": "t3590",
    }
    assert connection.committed is True
    assert connection.cursor_instance.closed is True


def test_update_account_audited_cid_deletes_cids_for_the_selected_account_and_audit():
    connection = FakeConnection(None)

    result = update_account_audited_cid(connection, 8355, 9777, "", "t3590")

    assert result == ""
    assert connection.cursor_instance.sql == DELETE_AUDITED_CID_SQL
    assert connection.cursor_instance.parameters == {
        "nr_seq_conta": 9777,
        "nr_seq_analise": 8355,
    }
    assert connection.committed is True
    assert connection.cursor_instance.closed is True


def test_search_cids_uses_code_or_description_term():
    connection = FakeConnection(None, [("Z479", "Seguimento ortopedico nao especificado")])

    result = search_cids(connection, "ortopedico")

    assert result == [{"code": "Z479", "description": "Seguimento ortopedico nao especificado"}]
    assert connection.cursor_instance.sql == CID_SEARCH_SQL
    assert connection.cursor_instance.parameters == {"term": "ortopedico"}
    assert connection.cursor_instance.closed is True
