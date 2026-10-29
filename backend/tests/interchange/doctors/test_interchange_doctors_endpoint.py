import pytest

from app.routers.interchange import interchange_doctors as router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_get_catalog_uses_requested_connection_and_closes_it(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *args: connection))
    monkeypatch.setattr(
        router,
        "get_interchange_doctor_catalog",
        lambda db: received.update(connection=db) or [{"code": "370", "active": True}],
    )

    with authenticated_client() as client:
        response = client.get("/interchange-doctors?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [{"code": "370", "active": True}]
    assert received == {"connection": connection}
    assert connection.closed is True


def test_get_nurse_physician_links_returns_catalog_values_and_closes_connection(monkeypatch):
    connection = FakeConnection()
    received = {}
    links = [{"nurseMemberSequence": "101", "doctorMemberSequence": "205", "active": True}]
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *args: connection))
    monkeypatch.setattr(
        router,
        "get_interchange_nurse_physician_links",
        lambda db: received.update(connection=db) or links,
    )

    with authenticated_client() as client:
        response = client.get("/interchange-doctors/nurse-physician?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == links
    assert received == {"connection": connection}
    assert connection.closed is True


def test_update_nurse_physician_link_saves_and_records_audit_event(monkeypatch):
    connection = FakeConnection()
    saved = {}
    events = []
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "save_interchange_nurse_physician_link",
        lambda *args: saved.update(args=args),
    )
    monkeypatch.setattr(
        router,
        "record_audit_event",
        lambda *args, **kwargs: events.append((args, kwargs)),
    )

    with authenticated_client(username="ana") as client:
        response = client.put(
            "/interchange-doctors/nurse-physician/101?connection=OPS_Projetos",
            json={"doctor_member_sequence": 205, "active": True},
        )

    assert response.status_code == 200
    assert response.json() == {
        "nurseMemberSequence": 101,
        "doctorMemberSequence": 205,
        "active": True,
    }
    assert saved["args"] == (connection, 101, 205, True, "ana")
    assert events[0][1]["resource_type"] == "INTERCHANGE_NURSE_PHYSICIAN_LINK"
    assert events[0][1]["details"] == {
        "changed_fields": ["doctor_member_sequence", "active"],
        "doctor_member_sequence": 205,
        "active": True,
    }
    assert connection.closed is True


@pytest.mark.parametrize(
    ("failure", "expected_status"),
    [
        (LookupError("Enfermeiro não encontrado."), 404),
        (ValueError("Selecione um médico."), 422),
    ],
)
def test_update_nurse_physician_link_maps_catalog_errors_and_closes_connection(
    monkeypatch, failure, expected_status
):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "save_interchange_nurse_physician_link",
        lambda *_: (_ for _ in ()).throw(failure),
    )

    with authenticated_client() as client:
        response = client.put(
            "/interchange-doctors/nurse-physician/101?connection=OPS_Projetos",
            json={"doctor_member_sequence": 205, "active": True},
        )

    assert response.status_code == expected_status
    assert response.json()["detail"] == str(failure)
    assert connection.closed is True


def test_update_nurse_physician_link_rejects_invalid_sequence_and_active_without_doctor():
    with authenticated_client() as client:
        invalid_sequence = client.put(
            "/interchange-doctors/nurse-physician/0?connection=OPS_Projetos",
            json={"doctor_member_sequence": 205, "active": True},
        )
        missing_doctor = client.put(
            "/interchange-doctors/nurse-physician/101?connection=OPS_Projetos",
            json={"doctor_member_sequence": None, "active": True},
        )

    assert invalid_sequence.status_code == 422
    assert missing_doctor.status_code == 422


def test_update_saves_authenticated_username_and_records_change(monkeypatch):
    connection = FakeConnection()
    saved = {}
    events = []
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *args: connection))
    monkeypatch.setattr(
        router,
        "save_interchange_doctor",
        lambda *args: saved.update(args=args),
    )
    monkeypatch.setattr(
        router,
        "record_audit_event",
        lambda *args, **kwargs: events.append((args, kwargs)),
    )

    with authenticated_client(username="ana") as client:
        response = client.put(
            "/interchange-doctors/370?connection=OPS_Projetos",
            json={"active": True},
        )

    assert response.status_code == 200
    assert response.json() == {"memberSequence": 370, "active": True}
    assert saved["args"] == (connection, 370, True, "ana")
    assert events[0][1]["category"] == "CHANGE"
    assert events[0][1]["resource_type"] == "INTERCHANGE_DOCTOR"
    assert events[0][1]["resource_id"] == 370
    assert events[0][1]["details"]["new_code"] == "ACTIVE"
    assert connection.closed is True


def test_update_maps_catalog_errors_and_closes_connection(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "save_interchange_doctor",
        lambda *_: (_ for _ in ()).throw(LookupError("Médico não encontrado.")),
    )

    with authenticated_client() as client:
        response = client.put(
            "/interchange-doctors/370?connection=OPS_Projetos",
            json={"active": False},
        )

    assert response.status_code == 404
    assert response.json()["detail"] == "Médico não encontrado."
    assert connection.closed is True


def test_update_maps_invalid_status_to_unprocessable_entity(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "save_interchange_doctor",
        lambda *_: (_ for _ in ()).throw(ValueError("Situação inválida.")),
    )

    with authenticated_client() as client:
        response = client.put(
            "/interchange-doctors/370?connection=OPS_Projetos",
            json={"active": False},
        )

    assert response.status_code == 422
    assert response.json()["detail"] == "Situação inválida."
    assert connection.closed is True


def test_update_rejects_invalid_sequence_and_payload():
    with authenticated_client() as client:
        invalid_sequence = client.put(
            "/interchange-doctors/0?connection=OPS_Projetos",
            json={"active": True},
        )
        invalid_payload = client.put(
            "/interchange-doctors/370?connection=OPS_Projetos",
            json={"active": "sim"},
        )

    assert invalid_sequence.status_code == 422
    assert invalid_payload.status_code == 422


def test_bulk_role_applies_one_role_and_records_audit_event(monkeypatch):
    connection = FakeConnection()
    saved = {}
    events = []
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *args: connection))
    monkeypatch.setattr(
        router,
        "save_interchange_doctor_roles",
        lambda *args: saved.update(args=args) or len(args[1]),
    )
    monkeypatch.setattr(
        router,
        "record_audit_event",
        lambda *args, **kwargs: events.append((args, kwargs)),
    )

    with authenticated_client(username="ana") as client:
        response = client.put(
            "/interchange-doctors/bulk/role?connection=OPS_Projetos",
            json={"member_sequences": [370, 289], "role": "M"},
        )

    assert response.status_code == 200
    assert response.json() == {
        "memberSequences": [370, 289],
        "updatedCount": 2,
        "role": "M",
        "roleName": "Médica",
    }
    assert saved["args"] == (connection, [370, 289], "M", "ana")
    assert events[0][1]["resource_type"] == "INTERCHANGE_DOCTOR_ROLE"
    assert events[0][1]["details"] == {"affected_count": 2, "new_code": "M"}
    assert connection.closed is True


def test_bulk_role_maps_missing_user_error(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "save_interchange_doctor_roles",
        lambda *_: (_ for _ in ()).throw(LookupError("Usuário não encontrado.")),
    )

    with authenticated_client() as client:
        response = client.put(
            "/interchange-doctors/bulk/role?connection=OPS_Projetos",
            json={"member_sequences": [370], "role": "G"},
        )

    assert response.status_code == 404
    assert response.json()["detail"] == "Usuário não encontrado."
    assert connection.closed is True


def test_bulk_role_rejects_invalid_payload():
    with authenticated_client() as client:
        empty_selection = client.put(
            "/interchange-doctors/bulk/role?connection=OPS_Projetos",
            json={"member_sequences": [], "role": "G"},
        )
        invalid_role = client.put(
            "/interchange-doctors/bulk/role?connection=OPS_Projetos",
            json={"member_sequences": [370], "role": "X"},
        )
        duplicate_sequence = client.put(
            "/interchange-doctors/bulk/role?connection=OPS_Projetos",
            json={"member_sequences": [370, 370], "role": "E"},
        )

    assert empty_selection.status_code == 422
    assert invalid_role.status_code == 422
    assert duplicate_sequence.status_code == 422
