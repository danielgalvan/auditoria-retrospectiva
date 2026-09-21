from app.services.responsible_groups_data import get_forwarding_groups, get_responsible_groups


class R:
    def fetchall(self):
        return [(151, "Grupo de Teste")]

    def close(self):
        pass


class C:
    def __init__(self):
        self.calls = []
        self.closed = False

    def var(self, _):
        self.out = type("O", (), {})()
        self.out.getvalue = lambda: self.out.value
        return self.out

    def callproc(self, n, p):
        self.calls.append((n, p))
        p[-1].value = R()

    def close(self):
        self.closed = True


class Conn:
    def __init__(self):
        self.c = C()

    def cursor(self):
        return self.c


def test_get_responsible_groups_uses_package():
    q = Conn()
    assert get_responsible_groups(q, 1) == [{"id": 151, "name": "Grupo de Teste"}]
    assert q.c.calls[0][0].endswith("OBTER_GRUPOS_RESPONSAVEIS")


def test_get_forwarding_groups_uses_package():
    q = Conn()

    assert get_forwarding_groups(q, 1, 61) == [{"id": 151, "name": "Grupo de Teste"}]
    assert q.c.calls[0][0].endswith("OBTER_GRUPOS_ENCAMINHAMENTO")
    assert q.c.calls[0][1][:-1] == [1, 61]
