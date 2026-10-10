from app.services.audit.context.beneficiary_search_data import search_beneficiaries


class R:
    def __init__(self, rows):
        self.rows = rows

    def fetchall(self):
        return self.rows

    def close(self):
        pass


class C:
    def __init__(self, rows):
        self.rows = rows
        self.calls = []

    def var(self, _):
        self.out = type("O", (), {})()
        self.out.getvalue = lambda: self.out.value
        return self.out

    def callproc(self, n, p):
        self.calls.append((n, p))
        p[-1].value = R(self.rows)

    def close(self):
        pass


class Conn:
    def __init__(self, c):
        self.c = c
        self.requested = False

    def cursor(self):
        self.requested = True
        return self.c


def test_search_beneficiaries_uses_package():
    c = C([("00320000051987210", "Anne Souza")])
    assert search_beneficiaries(Conn(c), "Anne") == [
        {"id": "00320000051987210", "name": "Anne Souza"}
    ]
    assert c.calls[0][0].endswith("PESQUISAR_BENEFICIARIOS")


def test_search_beneficiaries_ignores_short_text():
    q = Conn(C([]))
    assert search_beneficiaries(q, "An") == []
    assert not q.requested
