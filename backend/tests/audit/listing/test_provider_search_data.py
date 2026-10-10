from app.services.audit.listing.provider_search_data import search_providers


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
        self.closed = False
        self.calls = []

    def var(self, _):
        self.out = type("O", (), {})()
        self.out.getvalue = lambda: self.out.value
        return self.out

    def callproc(self, n, p):
        self.calls.append((n, p))
        p[-1].value = R(self.rows)

    def close(self):
        self.closed = True


class Conn:
    def __init__(self, c):
        self.c = c
        self.requested = False

    def cursor(self):
        self.requested = True
        return self.c


def test_search_providers_uses_package():
    c = C([(27014, "Hospital das Nacoes Ltda")])
    assert search_providers(Conn(c), "Hospital das", 1) == [
        {"id": "27014", "code": "27014", "name": "Hospital das Nacoes Ltda"}
    ]
    assert c.calls[0][0].endswith("PESQUISAR_PRESTADORES")


def test_search_providers_ignores_short_text():
    q = Conn(C([]))
    assert search_providers(q, "Ho", 1) == []
    assert not q.requested
