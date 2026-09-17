from datetime import date, datetime

from app.services.interchange_report_interface import (
    INTERCHANGE_REPORT_INT_FIELDS,
    delete_interchange_report_interface,
    get_interchange_report_interface,
    save_interchange_report_interface,
)


class ResultCursor:
    def __init__(self, rows): self.rows = list(rows)
    def fetchone(self): return self.rows.pop(0) if self.rows else None
    def fetchall(self): return self.rows
    def close(self): pass


class Var:
    def __init__(self, value=None): self.value = value
    def getvalue(self): return self.value


class Cursor:
    def __init__(self, values): self.values, self.calls, self.closed = values, [], False
    def var(self, *_args, **_kwargs): return Var(self.values.pop(0) if self.values else None)
    def callproc(self, name, params): self.calls.append((name, params))
    def close(self): self.closed = True


class Connection:
    def __init__(self, cursor_values):
        self.cursor_values = cursor_values
        self.cursors, self.committed, self.rolled_back = [], False, False
    def cursor(self):
        cursor = Cursor(self.cursor_values.pop(0))
        self.cursors.append(cursor)
        return cursor
    def commit(self): self.committed = True
    def rollback(self): self.rolled_back = True


HEADER = (41, "S", datetime(2026, 9, 2, 8, 30), None, "Maria", "REQ", "158", None, None, "35 anos", 88)


def test_reads_report_exclusively_through_package():
    details = [None] * len(INTERCHANGE_REPORT_INT_FIELDS)
    details[1], details[3] = "N", date(2026, 9, 2)
    connection = Connection([[ResultCursor([HEADER]), ResultCursor([(99, 5, 3070115, "Procedimento", date(2026, 9, 2))]), ResultCursor([tuple(details)])]])

    report = get_interchange_report_interface(connection, 1720, 7260)

    assert report["reportId"] == "41"
    assert report["details"]["IE_PROCED_PRINC_AUT"] == "no"
    assert [call[0] for call in connection.cursors[0].calls] == [
        "INTERFACE_INTERCAMBIO_PCK.OBTER_CABECALHO",
        "INTERFACE_INTERCAMBIO_PCK.OBTER_PROCEDIMENTOS",
        "INTERFACE_INTERCAMBIO_PCK.OBTER_DETALHES",
    ]


def test_save_delegates_persistence_to_package_and_returns_saved_report():
    connection = Connection([[None], [ResultCursor([HEADER]), ResultCursor([]), ResultCursor([None])]])
    data = {"nr_seq_conta": 7260, "ie_conta_parcial": True, "nm_beneficiario": "Maria", "nr_requisicao": "", "cd_beneficiario": "158", "ds_idade": "35 anos", "dt_periodo_inicio": None, "dt_periodo_fim": None, "dt_internacao": None, "dt_alta": None, "procedures": [], "details": {}}

    saved = save_interchange_report_interface(connection, 1720, data, "t3590")

    assert saved["reportId"] == "41"
    assert connection.committed is True
    assert connection.cursors[0].calls[0][0] == "INTERFACE_INTERCAMBIO_PCK.SALVAR_RELATORIO"


def test_delete_delegates_to_package():
    connection = Connection([["S"]])

    assert delete_interchange_report_interface(connection, 1720, 7260) is True
    assert connection.committed is True
    assert connection.cursors[0].calls[0][0] == "INTERFACE_INTERCAMBIO_PCK.EXCLUIR_RELATORIO"
