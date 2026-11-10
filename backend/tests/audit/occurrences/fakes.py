class FakeVariable:
    def __init__(self):
        self.value = None

    def getvalue(self):
        return self.value

    def setvalue(self, _position, value):
        self.value = value


class FakeCursor:
    def __init__(self, rows=None):
        self.rows = rows or []
        self.procedure = None
        self.parameters = None
        self.closed = False

    def var(self, _type):
        return FakeVariable()

    def callproc(self, procedure, parameters):
        self.procedure = procedure
        self.parameters = parameters
        if procedure.endswith(
            (
                "OBTER_OCORRENCIAS",
                "OBTER_DECISAO_COBRANCA",
                "OBTER_PARECERES_ITEM",
                "OBTER_HISTORICO_ITEM",
                "OBTER_PARECERES_CONTA",
                "OBTER_OBSERVACAO_GLOSA_OCORRENCIA",
            )
        ):
            parameters[-1].value = self
        elif procedure.endswith("LIBERAR_OCORRENCIA"):
            parameters[6].setvalue(0, 2702)

    def fetchall(self):
        return self.rows

    def fetchone(self):
        return self.rows[0] if self.rows else None

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self._cursor = cursor

    def cursor(self):
        return self._cursor
