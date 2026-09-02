doctors: list[dict] = []


def add_doctor(data: dict) -> dict:
    doctor = {
        **data,
        "cd_medico": max((item["cd_medico"] for item in doctors), default=0) + 1,
        "ie_ativo": "1",
    }
    doctors.append(doctor)
    return doctor


def update_doctor(cd_medico: int, data: dict) -> dict | None:
    doctor = next((item for item in doctors if item["cd_medico"] == cd_medico), None)

    if doctor is None:
        return None

    doctor.update(data)
    return doctor
