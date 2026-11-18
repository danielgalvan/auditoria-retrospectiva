from datetime import datetime

from app.services.audit.listing.audit_search_result_mapper import (
    map_interface_rows,
)


def build_row(sequence=9145):
    return (
        sequence,
        "Auditor de Teste",
        772,
        "Guia de consulta",
        "Grupo de Teste",
        "Prestador de Teste",
        "Cooperativa",
        "Contas de intercâmbio",
        datetime(2026, 8, 24),
        datetime(2026, 8, 24),
        datetime(2026, 8, 29),
        346.58,
        200,
        50,
        150,
        "Em auditoria",
        "SITUACAO_ANALISE",
        1871,
        295,
        "Aglaci",
        11,
        datetime(2026, 8, 24),
        "CONTA AMBULATORIAL",
        datetime(2026, 8, 29, 9, 1, 7),
        "27014",
        "001051834",
    )


def test_map_interface_rows_formats_the_native_cursor_contract():
    audit = map_interface_rows([build_row()], 2551)[0]

    assert audit["nrSeqAnalise"] == 9145
    assert audit["nrIdTransacao"] == 2551
    assert audit["presentedValue"] == "R$ 346,58"
    assert audit["calculatedValue"] == "R$ 200,00"
    assert audit["discountedValue"] == "R$ 50,00"
    assert audit["releasedValue"] == "R$ 150,00"
    assert audit["protocol"] == "1871"
    assert audit["providerProtocolNumber"] == "001051834"
    assert audit["operatorGuide"] == "295"
    assert audit["beneficiary"] == "Aglaci"
    assert audit["cardNumber"] == "11"
    assert audit["codBeneficiario"] == "11"
    assert audit["accountType"] == "CONTA AMBULATORIAL"
    assert audit["analysisDeadline"] == "29/08/2026"
    assert audit["providerCode"] == "27014"
    assert "attendanceDate" not in audit
    assert "priority" not in audit


def test_map_interface_rows_formats_attendance_date_from_extended_cursor_contract():
    row = (*build_row(), None, datetime(2026, 9, 15, 13, 45, 10))

    audit = map_interface_rows([row], 2551)[0]

    assert audit["attendanceDate"] == "15/09/2026"


def test_map_interface_rows_includes_attendance_interval_days():
    row = (
        *build_row(),
        None,
        datetime(2026, 9, 15, 13, 45, 10),
        1,
    )

    audit = map_interface_rows([row], 2551)[0]

    assert audit["attendanceIntervalDays"] == 1


def test_map_interface_rows_keeps_missing_attendance_interval_as_none():
    row = (*build_row(), None, datetime(2026, 9, 15, 13, 45, 10), None)

    audit = map_interface_rows([row], 2551)[0]

    assert audit["attendanceIntervalDays"] is None
