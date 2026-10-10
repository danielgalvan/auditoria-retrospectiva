from datetime import datetime

import pytest

from app.services.audit.audit_protocol_data import (
    get_account_protocol_number,
    get_audit_protocol,
    get_audit_protocols,
)


class FakeNumberVariable:
    def __init__(self, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, row, protocol_number=1988):
        self.row = row
        self.protocol_number = protocol_number
        self.closed = False

    def var(self, variable_type):
        if variable_type is int:
            return FakeNumberVariable(self.protocol_number)
        return self

    def getvalue(self):
        return self

    def callproc(self, name, parameters):
        self.procedure = (name, parameters)

    def execute(self, sql, **parameters):
        self.sql = sql
        self.parameters = parameters

    def fetchone(self):
        return self.row

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor

    def cursor(self):
        return self.cursor_instance


def test_protocol_detail_returns_none_when_oracle_finds_no_protocol():
    cursor = FakeCursor(None)

    result = get_audit_protocol(FakeConnection(cursor), 1527)

    assert result is None
    assert cursor.procedure[0] == (
        "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_DETALHE_PROTOCOLO"
    )
    assert cursor.closed is True


def test_get_account_protocol_number_reads_output_variable_and_closes_cursor():
    cursor = FakeCursor(None, protocol_number=7341)

    result = get_account_protocol_number(FakeConnection(cursor), 1726, 1992)

    assert result == 7341
    assert cursor.procedure[0] == (
        "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_PROTOCOLO_CONTA"
    )
    assert cursor.procedure[1][:2] == [1726, 1992]
    assert isinstance(cursor.procedure[1][2], FakeNumberVariable)
    assert cursor.closed is True


def test_get_account_protocol_number_returns_none_for_empty_output():
    cursor = FakeCursor(None, protocol_number=None)

    result = get_account_protocol_number(FakeConnection(cursor), 1726, 1992)

    assert result is None
    assert cursor.closed is True


def test_protocol_detail_maps_tasy_status_and_readonly_fields():
    cursor = FakeCursor(
        (
            1527,
            datetime(2026, 9, 4),
            datetime(2026, 9, 4),
            None,
            datetime(2026, 9, 1),
            "Lilian Regina Lang",
            "Médico Cooperado",
            "Guia de consulta",
            "Unimed teste",
            "A",
            2,
            0,
            "N",
            "Observação",
            "S",
            "Apresentação automática",
            "2",
            "",
            "",
            "PR",
            "01 - Médico Cooperado",
            "4.03.00",
            1075,
            270,
            270,
            0,
            0,
            270,
            0,
        )
    )

    result = get_audit_protocol(FakeConnection(cursor), 1527)

    assert result["presentationType"] == "Apresentação"
    assert result["maximumQuantity"] == "2"
    assert result["providerTotalValue"] == "R$ 0,00"
    assert result["analysisBatch"] == "1075"
    assert result["tissVersion"] == "4.03.00"
    assert result["status"] == "Em análise"
    assert result["releasedValue"] == "R$ 270,00"
    assert (
        cursor.procedure[0]
        == "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_DETALHE_PROTOCOLO"
    )
    assert cursor.closed is True


class ProtocolListCursor(FakeCursor):
    def __init__(self, rows, error=None):
        super().__init__(None)
        self.rows = rows
        self.error = error
        self.close_count = 0

    def fetchall(self):
        if self.error:
            raise self.error
        return self.rows

    def close(self):
        self.close_count += 1
        super().close()


@pytest.mark.parametrize("count", [0, 1, 2])
def test_protocol_list_maps_all_distinct_protocols_for_the_analysis(count):
    rows = []
    for index in range(count):
        row = [None] * 30
        row[0] = 1819 + index
        row[5] = "Hospital"
        row[9] = "R"
        row[11] = 1234.56
        row[16] = "6"
        row[29] = index + 1
        rows.append(tuple(row))
    cursor = ProtocolListCursor(rows)
    result = get_audit_protocols(FakeConnection(cursor), 9885)
    assert [item["protocolNumber"] for item in result] == [str(1819 + i) for i in range(count)]
    assert [item["accountCount"] for item in result] == list(range(1, count + 1))
    for protocol in result:
        assert protocol["presentationType"] == "Reapresentação"
        assert protocol["providerTotalValue"] == "R$ 1.234,56"
        assert protocol["status"] == "Pago"
        assert protocol["receivedAt"] == ""
    assert cursor.procedure[0] == "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_PROTOCOLOS_ANALISE"
    assert cursor.procedure[1][0] == 9885
    assert cursor.close_count == 2


def test_protocol_list_closes_both_cursors_when_fetch_fails():
    cursor = ProtocolListCursor([], error=RuntimeError("consulta falhou"))
    with pytest.raises(RuntimeError, match="consulta falhou"):
        get_audit_protocols(FakeConnection(cursor), 9885)
    assert cursor.close_count == 2


def test_protocol_list_closes_command_cursor_when_package_fails():
    class FailingCursor(ProtocolListCursor):
        def callproc(self, *_):
            raise RuntimeError("package falhou")

    cursor = FailingCursor([])
    with pytest.raises(RuntimeError, match="package falhou"):
        get_audit_protocols(FakeConnection(cursor), 9885)
    assert cursor.close_count == 1
