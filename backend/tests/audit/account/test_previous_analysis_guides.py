from datetime import datetime

from app.services.audit.context.previous_analysis_guides import get_previous_analysis_guides


class FakeCursor:
    def __init__(self, rows):
        self.rows = rows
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
        self.cursor_instance = cursor

    def cursor(self):
        return self.cursor_instance


def test_get_previous_analysis_guides_maps_totals_by_account():
    cursor = FakeCursor(
        [
            (
                7260,
                "Hospital Vita Batel S A",
                datetime(2026, 7, 26),
                "Guia de SP/SADT",
                "114",
                "Em auditoria",
                173.29,
                0,
                173.29,
                1,
            ),
        ]
    )

    result = get_previous_analysis_guides(FakeConnection(cursor), 1720, 105)

    assert result == [
        {
            "accountNumber": "7260",
            "number": "114",
            "provider": "Hospital Vita Batel S A",
            "issuedDate": "26/07/2026",
            "type": "Guia de SP/SADT",
            "originalValue": 173.29,
            "currentValue": 0,
            "discountValue": 173.29,
            "itemQuantity": 1,
            "status": "Em auditoria",
        }
    ]
    assert cursor.procedure[0].endswith("OBTER_GUIAS_ANTERIORES")
    assert cursor.closed is True


def test_missing_previous_guide_text_and_date_are_empty_for_interface_formatter():
    cursor = FakeCursor([(1, None, None, None, None, None, None, None, None, None)])

    result = get_previous_analysis_guides(FakeConnection(cursor), 1720, 105)

    assert result[0]["provider"] == ""
    assert result[0]["issuedDate"] == ""
    assert result[0]["type"] == ""
