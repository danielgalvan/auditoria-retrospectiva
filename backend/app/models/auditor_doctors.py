doctors = [
    {"cd_medico": 1, "ds_nome": "Dr. Auditor Teste", "cd_crm": "CRM/PR 12345", "ie_ativo": "1"},
    {"cd_medico": 2, "ds_nome": "Dra. Marina Costa", "cd_crm": "CRM/PR 23456", "ie_ativo": "1"},
    {"cd_medico": 3, "ds_nome": "Dr. Ricardo Alves", "cd_crm": "CRM/PR 34567", "ie_ativo": "1"},
    {"cd_medico": 4, "ds_nome": "Dra. Helena Souza", "cd_crm": "CRM/PR 45678", "ie_ativo": "1"},
    {"cd_medico": 5, "ds_nome": "Dr. Médico Inativo", "cd_crm": "CRM/PR 56789", "ie_ativo": "0"},
]


def add_doctor(data: dict) -> dict:
    doctor = {
        **data,
        "cd_medico": max(item["cd_medico"] for item in doctors) + 1,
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
