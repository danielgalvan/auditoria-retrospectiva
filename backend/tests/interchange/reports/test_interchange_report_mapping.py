from datetime import date, datetime

from app.services.interchange.reports.interchange_report_mapping import (
    INTERCHANGE_REPORT_INT_FIELDS,
    format_date,
    format_datetime,
    map_details,
)


def test_interchange_report_mapping_normalizes_dates_and_yes_no_flags():
    values = [None] * len(INTERCHANGE_REPORT_INT_FIELDS)
    values[1] = "N"
    values[3] = date(2026, 9, 2)
    values[4] = "S"

    assert format_datetime(datetime(2026, 9, 2, 8, 30)) == "2026-09-02T08:30"
    assert format_date(date(2026, 9, 2)) == "2026-09-02"
    assert map_details(tuple(values)) == {
        "IE_PROCED_PRINC_AUT": "no",
        "DT_PROCED_PRINC_AUT": "2026-09-02",
        "IE_ALT_PROCED_ATEND": "yes",
    }
