from app.services.audit.items.account_honoraria_data import get_account_honoraria


class FakeResultCursor:
    def __init__(self, rows, columns):
        self.rows = rows
        self.description = [(column,) for column in columns]
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeVariable:
    def __init__(self):
        self.value = None

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, outputs):
        self.outputs = iter(outputs)
        self.calls = []
        self.closed = False

    def var(self, _):
        return FakeVariable()

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        parameters[-1].value = next(self.outputs)

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self._cursor = cursor

    def cursor(self):
        return self._cursor


def test_audit_honoraria_returns_released_medical_fees_from_the_tasy_transaction():
    honoraria_cursor = FakeResultCursor(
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
                2,
                163.37,
                0,
                163.37,
                2,
                0,
                2,
                0,
                "S",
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
                1,
                1,
                0,
                0,
                "S",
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
            "QT_APRESENTADA",
            "VL_APRESENTADO_HI",
            "VL_GLOSA_HI",
            "VL_LIBERADO_HI",
            "QT_RESUMO_ITEM_COBRADO",
            "QT_RESUMO_ITEM_GLOSADO",
            "QT_RESUMO_ITEM_AUTORIZADO",
            "QT_ITEM_PENDENTE",
            "IE_ITEM_ANALISADO",
        ],
    )
    participants_cursor = FakeResultCursor(
        [
            (
                90,
                61383,
                1,
                "Dr. Ricardo Alves",
                "Cirurgião",
                "123.456.789-00",
                "CRM",
                "54321",
                "PR",
                "Cirurgia geral",
                "225125",
                "L",
                1,
                1,
            )
        ],
        [
            "NR_SEQ_PARTICIPANTE",
            "NR_SEQ_CONTA_PROC",
            "NR_SEQ_GRAU_PARTIC",
            "NM_MEDICO_EXECUTOR_IMP",
            "DS_GRAU_PARTICIPACAO",
            "CD_OPERADORA_CPF",
            "SG_CONSELHO",
            "NR_CONSELHO",
            "UF_CONSELHO",
            "DS_ESPECIALIDADE",
            "CD_CBO",
            "IE_STATUS",
            "QT_GLOSA_ATIVA",
            "QT_GLOSAS_ATIVAS",
        ],
    )
    cursor = FakeCursor([honoraria_cursor, participants_cursor])

    result = get_account_honoraria(FakeConnection(cursor), 9881, 2138)

    assert result == [
        {
            "id": "43",
            "accountNumber": "13407",
            "guideNumber": "390",
            "guideLabel": "Honorários",
            "procedureAccountId": "61383",
            "accessRouteCode": "",
            "accessRoute": "",
            "techniqueUsed": "",
            "occurrenceCount": 0,
            "procedureCode": "10104020",
            "procedureDescription": "Procedimento",
            "professionalName": "Clínica Exemplo",
            "participationDegree": "Intensivista",
            "participationCode": "13",
            "procedureParticipantId": "",
            "billedQuantity": 2,
            "discountedItemQuantity": 0,
            "finalQuantity": 2,
            "summaryBilledQuantity": 2,
            "summaryDiscountedQuantity": 0,
            "summaryAuthorizedQuantity": 2,
            "pendingItemQuantity": 0,
            "isAnalyzed": True,
            "currentValue": 163.37,
            "auditedValue": 0,
            "finalValue": 163.37,
            "participants": [
                {
                    "id": "90",
                    "participationOrder": 1,
                    "status": "L",
                    "name": "Dr. Ricardo Alves",
                    "participationDegree": "Cirurgião",
                    "operatorCodeCpf": "123.456.789-00",
                    "council": "CRM",
                    "councilNumber": "54321",
                    "councilState": "PR",
                    "specialty": "Cirurgia geral",
                    "specialtyCode": "225125",
                    "discountedItemQuantity": 1,
                    "hasActiveGlosa": True,
                }
            ],
        },
        {
            "id": "44",
            "accountNumber": "13408",
            "guideNumber": "391",
            "guideLabel": "Honorários",
            "procedureAccountId": "61384",
            "accessRouteCode": "",
            "accessRoute": "",
            "techniqueUsed": "",
            "occurrenceCount": 0,
            "procedureCode": "10104020",
            "procedureDescription": "Procedimento em outra conta",
            "professionalName": "Clínica Exemplo",
            "participationDegree": "Intensivista",
            "participationCode": "13",
            "procedureParticipantId": "",
            "billedQuantity": 1,
            "discountedItemQuantity": 1,
            "finalQuantity": 0,
            "summaryBilledQuantity": 1,
            "summaryDiscountedQuantity": 1,
            "summaryAuthorizedQuantity": 0,
            "pendingItemQuantity": 0,
            "isAnalyzed": True,
            "currentValue": 80,
            "auditedValue": 0,
            "finalValue": 80,
            "participants": [],
        },
    ]
    assert [call[0].rsplit(".", 1)[-1] for call in cursor.calls] == [
        "OBTER_HONORARIOS",
        "OBTER_HONORARIOS_PARTICIPANTES",
    ]
    assert cursor.calls[0][1][:2] == [9881, 2138]
    assert cursor.calls[1][1][:2] == [9881, 2138]
    assert honoraria_cursor.closed is True
    assert participants_cursor.closed is True
    assert cursor.closed is True
