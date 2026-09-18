import pytest
from pydantic import ValidationError

from app.schemas.interchange_reports import InterchangeReportHeaderPayload


def test_interchange_report_rejects_incomplete_datetime_fields():
    with pytest.raises(ValidationError, match="data e a hora completamente"):
        InterchangeReportHeaderPayload(
            nr_seq_conta=1,
            ie_conta_parcial=False,
            dt_periodo_inicio="2026-09-03",
        )


def test_interchange_report_rejects_incomplete_date_fields():
    with pytest.raises(ValidationError, match="(?i)informe a data completamente"):
        InterchangeReportHeaderPayload(
            nr_seq_conta=1,
            ie_conta_parcial=False,
            procedures=[
                {
                    "ie_origem_proced": 5,
                    "cd_procedimento": 10101039,
                    "dt_procedimento": "2026-09",
                }
            ],
        )


def test_interchange_report_accepts_complete_dates_and_datetimes():
    payload = InterchangeReportHeaderPayload(
        nr_seq_conta=1,
        ie_conta_parcial=False,
        dt_periodo_inicio="2026-09-03T08:30",
        procedures=[
            {
                "ie_origem_proced": 5,
                "cd_procedimento": 10101039,
                "dt_procedimento": "2026-09-03",
            }
        ],
        details={"DT_PROCED_PRINC_AUT": "2026-09-03"},
    )

    assert payload.dt_periodo_inicio.hour == 8
    assert payload.procedures[0].dt_procedimento.isoformat() == "2026-09-03"


def test_interchange_report_rejects_missing_required_justification():
    with pytest.raises(ValidationError, match="DS_PROCED_PRINC_AUT: campo obrigatório"):
        InterchangeReportHeaderPayload(
            nr_seq_conta=1,
            ie_conta_parcial=False,
            details={"IE_PROCED_PRINC_AUT": "no"},
        )


def test_interchange_report_rejects_missing_required_utilization_fields():
    with pytest.raises(ValidationError, match="DS_ANTIBIOTICO: campo obrigatório"):
        InterchangeReportHeaderPayload(
            nr_seq_conta=1,
            ie_conta_parcial=False,
            details={"IE_ANTIBIOTICO": "yes"},
        )
