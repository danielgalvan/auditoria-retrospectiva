from app.services.audit.items.account_honoraria_data import get_account_honoraria


class FakeCursor:
    def __init__(self, rows, columns):
        self.rows = rows
        self.description = [(column,) for column in columns]
        self.closed = False

    def var(self, _):
        self.out = type("O", (), {})()
        self.out.getvalue = lambda: self.out.value
        return self.out

    def callproc(self, name, parameters):
        self.procedure = (name, parameters)
        parameters[-1].value = self

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self._cursor = cursor

    def cursor(self):
        return self._cursor


def test_audit_honoraria_returns_released_medical_fees_from_the_tasy_transaction():
    cursor = FakeCursor(
        [
            (
                43,
                13407,
                "390",
                61383,
                "10104020",
                "Procedimento",
                "Clínica Exemplo",
                "13",
                "Intensivista",
                1,
                163.37,
                0,
                163.37,
            ),
            (
                44,
                13408,
                "391",
                61384,
                "10104020",
                "Procedimento em outra conta",
                "Clínica Exemplo",
                "13",
                "Intensivista",
                1,
                80,
                0,
                80,
            ),
        ],
        [
            "NR_SEQ_HONORARIO",
            "NR_SEQ_CONTA",
            "CD_GUIA",
            "NR_SEQ_CONTA_PROC",
            "CD_PROCEDIMENTO",
            "DS_PROCEDIMENTO",
            "NM_PRESTADOR_EXEC",
            "CD_GRAU_PARTIC_TISS",
            "DS_GRAU_PARTIC",
            "QT_LIBERADO",
            "VL_APRESENTADO_HI",
            "VL_GLOSA_HI",
            "VL_LIBERADO_HI",
        ],
    )

    result = get_account_honoraria(FakeConnection(cursor), 9881, 2138)

    assert result == [
        {
            "id": "43",
            "accountNumber": "13407",
            "guideNumber": "390",
            "guideLabel": "Honorários",
            "procedureAccountId": "61383",
            "occurrenceCount": 0,
            "procedureCode": "10104020",
            "procedureDescription": "Procedimento",
            "professionalName": "Clínica Exemplo",
            "participationDegree": "Intensivista",
            "participationCode": "13",
            "billedQuantity": 1,
            "currentValue": 163.37,
            "auditedValue": 0,
            "finalValue": 163.37,
        },
        {
            "id": "44",
            "accountNumber": "13408",
            "guideNumber": "391",
            "guideLabel": "Honorários",
            "procedureAccountId": "61384",
            "occurrenceCount": 0,
            "procedureCode": "10104020",
            "procedureDescription": "Procedimento em outra conta",
            "professionalName": "Clínica Exemplo",
            "participationDegree": "Intensivista",
            "participationCode": "13",
            "billedQuantity": 1,
            "currentValue": 80,
            "auditedValue": 0,
            "finalValue": 80,
        },
    ]
    assert cursor.procedure[0].endswith("OBTER_HONORARIOS")
    assert cursor.procedure[1][:2] == [9881, 2138]
    assert cursor.closed is True
