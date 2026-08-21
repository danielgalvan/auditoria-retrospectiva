from app.models.account_tabs import build_audit_account


def build_interchange_report(audit: dict) -> dict:
    items = build_audit_account(audit["nrSeqAnalise"])["tabs"]["procedures"]["items"]
    return {
        "partialAccount": audit["status"] != "Encerrada",
        "periodStart": to_datetime_value(audit["startDate"], "08:00"),
        "periodEnd": to_datetime_value(audit["endDate"], "16:00"),
        "patient": {
            "name": audit["beneficiary"],
            "gigNumber": audit.get("gigNumber", ""),
            "beneficiaryCode": audit["codBeneficiario"],
            "admissionAt": to_datetime_value(audit["startDate"], "08:00"),
            "dischargeAt": to_datetime_value(audit["endDate"], "16:00"),
            "age": f"{audit['age']} anos",
            "gender": audit["gender"],
        },
        "procedures": [
            {
                "code": item["code"],
                "description": item["description"],
                "performedAt": to_date_value(item["date"]),
            }
            for item in items
        ],
    }


def to_date_value(value: str) -> str:
    day, month, year = value.split("/")
    return f"{year}-{month}-{day}"


def to_datetime_value(value: str, time: str) -> str:
    return f"{to_date_value(value)}T{time}"
