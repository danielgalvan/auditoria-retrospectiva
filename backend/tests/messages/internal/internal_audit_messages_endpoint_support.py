class FakeConnection:
    def __init__(self, status="Em auditoria"):
        self.closed = False
        self.status = status

    def cursor(self):
        return FakeCursor(self.status)

    def close(self):
        self.closed = True

    def commit(self):
        pass

    def rollback(self):
        pass


class FakeCursor:
    def var(self, _type):
        output = type("Output", (), {})()
        output.getvalue = lambda: output.value
        return output

    def callproc(self, name, parameters):
        output = parameters[-1]
        if name.endswith(".OBTER_ATIVO"):
            output.value = type(
                "EmptyBatchResult",
                (),
                {"fetchall": lambda _: [], "close": lambda _: None},
            )()
            return
        read_only = "S" if self.status == "Atendimento encerrado" else "N"
        output.value = type(
            "Result",
            (),
            {
                "fetchone": lambda _: (
                    self.status,
                    "T" if read_only == "S" else "A",
                    None,
                    None,
                    "t3590",
                    None,
                    None,
                    "S",
                    None,
                    read_only,
                    "",
                    "",
                    "N",
                ),
                "close": lambda _: None,
            },
        )()

    def __init__(self, status):
        self.status = status

    def execute(self, *_args, **_kwargs):
        pass

    def close(self):
        pass


