from app.services.account_cid_data import (
    get_account_cid,
    search_cids,
    update_account_audited_cid,
)


class Out:
    def __init__(self, value=None):
        self.value = value

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, row=None, rows=None):
        self.row = row
        self.rows = rows or []
        self.closed = False
        self.calls = []

    def var(self, _):
        self.output = Out(self)
        return self.output

    def callproc(self, name, params):
        self.calls.append((name, params))
        out = params[-1]
        if name.endswith("OBTER_CONTA"):
            out.value = FakeResult([self.row])
        elif name.endswith("PESQUISAR"):
            out.value = FakeResult(self.rows)
        elif name.endswith("SALVAR"):
            out.value = "M17"
        elif name.endswith("EXCLUIR"):
            out.value = "OK"

    def fetchone(self):
        return self.row

    def close(self):
        self.closed = True


class FakeResult:
    def __init__(self, rows):
        self.rows = rows

    def fetchone(self):
        return self.rows[0] if self.rows else None

    def fetchall(self):
        return self.rows

    def close(self):
        pass


class FakeConnection:
    def __init__(self, row=None, rows=None):
        self.cursor_instance = FakeCursor(row, rows)
        self.committed = False

    def cursor(self):
        return self.cursor_instance

    def commit(self):
        self.committed = True


def test_get_account_cid_returns_provider_and_audited_cid():
    c = FakeConnection(
        ("Z479", "Seguimento ortopedico nao especificado", "M17 – Gonartrose", None)
    )
    assert get_account_cid(c, 8355, 2922, 9777)["auditedCid"] == "M17 – Gonartrose"
    assert c.cursor_instance.calls[0][0].endswith("OBTER_CONTA")
    assert c.cursor_instance.calls[0][1][:3] == [8355, 2922, 9777]


def test_update_account_audited_cid_saves_through_package():
    c = FakeConnection()
    assert update_account_audited_cid(c, 8355, "M17", "t3590") == "M17"
    assert c.cursor_instance.calls[0][0].endswith("SALVAR")
    assert c.committed


def test_update_account_audited_cid_deletes_through_package():
    c = FakeConnection()
    assert update_account_audited_cid(c, 8355, "", "t3590") is None
    assert c.cursor_instance.calls[0][0].endswith("EXCLUIR")
    assert c.committed


def test_search_cids_uses_package():
    c = FakeConnection(rows=[("Z479", "Seguimento ortopedico nao especificado")])
    assert search_cids(c, "ortopedico") == [
        {"code": "Z479", "description": "Seguimento ortopedico nao especificado"}
    ]
    assert c.cursor_instance.calls[0][0].endswith("PESQUISAR")
