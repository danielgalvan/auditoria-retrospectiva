from app.services.audit.workflow.responsible_groups_data import get_forwarding_groups, get_responsible_groups


class R:
    def __init__(self, rows):
        self.rows = rows

    def fetchall(self):
        return self.rows

    def close(self):
        pass


class C:
    def __init__(self, responsible_rows=None):
        self.calls = []
        self.closed = False
        self.responsible_rows = responsible_rows

    def var(self, _):
        self.out = type("O", (), {})()
        self.out.getvalue = lambda: self.out.value
        return self.out

    def callproc(self, n, p):
        self.calls.append((n, p))
        rows = (
            self.responsible_rows or [(151, "Grupo de Teste", " G ")]
            if n.endswith("OBTER_GRUPOS_RESPONSAVEIS")
            else [(151, "Grupo de Teste")]
        )
        p[-1].value = R(rows)

    def close(self):
        self.closed = True


class Conn:
    def __init__(self, responsible_rows=None):
        self.c = C(responsible_rows)

    def cursor(self):
        return self.c


def test_get_responsible_groups_uses_package():
    q = Conn()
    assert get_responsible_groups(q, 1) == [
        {"id": 151, "name": "Grupo de Teste", "role": "G"}
    ]
    assert q.c.calls[0][0].endswith("OBTER_GRUPOS_RESPONSAVEIS")


def test_get_responsible_groups_preserves_groups_without_a_configured_role():
    q = Conn([(152, "Grupo sem papel", None)])

    assert get_responsible_groups(q, 1) == [
        {"id": 152, "name": "Grupo sem papel", "role": None}
    ]


def test_get_forwarding_groups_uses_package():
    q = Conn()

    assert get_forwarding_groups(q, 1, 61) == [{"id": 151, "name": "Grupo de Teste"}]
    assert q.c.calls[0][0].endswith("OBTER_GRUPOS_ENCAMINHAMENTO")
    assert q.c.calls[0][1][:-1] == [1, 61]
