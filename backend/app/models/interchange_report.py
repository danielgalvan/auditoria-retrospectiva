def build_interchange_report(technical_data: dict, beneficiary_data: dict) -> dict:
    """Monta o relatório exclusivamente com os dados reais da auditoria selecionada."""
    return {
        "partialAccount": technical_data["status"] != "Atendimento encerrado",
        "periodStart": to_datetime_value(technical_data["periodStart"], "08:00"),
        "periodEnd": to_datetime_value(technical_data["periodEnd"], "16:00"),
        "patient": {
            "name": beneficiary_data["beneficiary"],
            "gigNumber": "",
            "beneficiaryCode": beneficiary_data["codBeneficiario"],
            "admissionAt": to_datetime_value(technical_data["periodStart"], "08:00"),
            "dischargeAt": to_datetime_value(technical_data["periodEnd"], "16:00"),
            "age": beneficiary_data["age"],
            "gender": beneficiary_data["gender"],
        },
        "procedures": [],
    }


def to_date_value(value: str | None) -> str:
    if not value or value == "—":
        return ""
    day, month, year = value.split("/")
    return f"{year}-{month}-{day}"


def to_datetime_value(value: str, time: str) -> str:
    return f"{to_date_value(value)}T{time}"
