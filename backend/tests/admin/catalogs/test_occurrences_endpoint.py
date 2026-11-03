import pytest

from app.routers.admin.catalogs import occurrence_attachments as attachments_router
from app.routers.admin.catalogs import occurrence_catalog as catalog_router
from tests.audit_endpoint_helpers import (
    FakeConnection,
    authenticated_client,
    as_managed_connection,
)


def test_get_catalog_uses_session_connection_and_closes_it(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        catalog_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        catalog_router,
        "get_occurrence_catalog",
        lambda db: (
            received.update(connection=db)
            or [{"sequence": 119, "occurrenceType": "A", "enabled": True}]
        ),
    )

    with authenticated_client() as client:
        response = client.get("/occurrence-catalogs?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [
        {"sequence": 119, "occurrenceType": "A", "enabled": True}
    ]
    assert received == {"connection": connection}
    assert connection.closed is True


def test_save_configuration_records_audit_event_and_closes_connection(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        catalog_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        catalog_router,
        "save_occurrence_configuration",
        lambda *args: received.update(save_args=args),
    )
    monkeypatch.setattr(
        catalog_router,
        "record_audit_event",
        lambda *args, **kwargs: received.update(event=kwargs),
    )

    with authenticated_client(username="ana") as client:
        response = client.put(
            "/occurrence-catalogs/119?connection=OPS_Projetos",
            json={"occurrence_type": "A", "enabled": True},
        )

    assert response.status_code == 200
    assert response.json() == {
        "sequence": 119,
        "occurrenceType": "A",
        "enabled": True,
    }
    assert received["save_args"] == (connection, 119, "A", True, "ana")
    assert received["event"]["action"] == "occurrence_catalog_changed"
    assert received["event"]["details"] == {"occurrence_type": "A", "enabled": True}
    assert connection.closed is True


@pytest.mark.parametrize(
    ("error", "expected_status"),
    [
        (LookupError("Ocorrência ativa não encontrada."), 404),
        (ValueError("Selecione um tipo válido."), 422),
    ],
)
def test_save_maps_business_errors_and_closes_connection(
    monkeypatch, error, expected_status
):
    connection = FakeConnection()
    monkeypatch.setattr(
        catalog_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        catalog_router,
        "save_occurrence_configuration",
        lambda *_: (_ for _ in ()).throw(error),
    )

    with authenticated_client() as client:
        response = client.put(
            "/occurrence-catalogs/119?connection=OPS_Projetos",
            json={"occurrence_type": "A", "enabled": True},
        )

    assert response.status_code == expected_status
    assert response.json()["detail"] == str(error)
    assert connection.closed is True


def test_get_occurrence_attachments_uses_occurrence_scope_and_closes_connection(
    monkeypatch,
):
    connection = FakeConnection()
    received = {}
    attachments = [{"sequence": 51, "fileName": "protocolo.pdf"}]
    monkeypatch.setattr(
        attachments_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        attachments_router,
        "get_occurrence_attachments",
        lambda db, occurrence_sequence: (
            received.update(connection=db, occurrence_sequence=occurrence_sequence)
            or attachments
        ),
    )

    with authenticated_client() as client:
        response = client.get(
            "/occurrence-catalogs/119/attachments?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json() == attachments
    assert received == {"connection": connection, "occurrence_sequence": 119}
    assert connection.closed


def test_add_occurrence_attachment_validates_upload_and_records_change(monkeypatch):
    connection = FakeConnection()
    received = {}
    attachment = {"sequence": 51, "displayName": "Manual", "fileName": "manual.pdf"}
    monkeypatch.setattr(
        attachments_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        attachments_router,
        "add_tasy_occurrence_attachment",
        lambda *args: received.update(add_args=args) or 51,
    )
    monkeypatch.setattr(
        attachments_router,
        "get_occurrence_attachments",
        lambda *_: [attachment],
    )
    monkeypatch.setattr(
        attachments_router,
        "record_audit_event",
        lambda *args, **kwargs: received.update(event=kwargs),
    )

    with authenticated_client(username="ana") as client:
        response = client.post(
            "/occurrence-catalogs/119/attachments?connection=OPS_Projetos",
            data={"display_name": "Manual", "attached_at": "2026-10-19"},
            files={"file": ("manual.pdf", b"pdf", "application/pdf")},
        )

    assert response.status_code == 201
    assert response.json() == attachment
    assert received["add_args"][:5] == (
        "OPS_Projetos",
        {
            "connection": "OPS_Projetos",
            "username": "ana",
            "audit_search_transaction_id": 2406,
            "audit_billing_transaction_id": 2077,
        },
        119,
        "manual.pdf",
        "Manual",
    )
    assert received["add_args"][5:] == ("application/pdf", b"pdf", "2026-10-19")
    assert received["event"]["action"] == "occurrence_attachment_added"
    assert connection.closed


def test_update_occurrence_attachment_keeps_occurrence_scope(monkeypatch):
    connection = FakeConnection()
    received = {}
    attachment = {
        "sequence": 51,
        "displayName": "Manual revisado",
        "fileName": "manual.pdf",
    }
    monkeypatch.setattr(
        attachments_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        attachments_router, "get_occurrence_attachments", lambda *_: [attachment]
    )
    monkeypatch.setattr(
        attachments_router,
        "get_occurrence_attachment_path",
        lambda *_: "tasy-storage://bucket/manual.pdf?manual.pdf",
    )
    monkeypatch.setattr(
        attachments_router,
        "update_tasy_occurrence_attachment",
        lambda *args: received.update(update_args=args),
    )
    monkeypatch.setattr(
        attachments_router,
        "record_audit_event",
        lambda *args, **kwargs: received.update(event=kwargs),
    )

    with authenticated_client() as client:
        response = client.put(
            "/occurrence-catalogs/119/attachments/51?connection=OPS_Projetos",
            data={"display_name": "Manual revisado", "attached_at": "2026-10-20"},
        )

    assert response.status_code == 200
    assert response.json() == attachment
    assert received["update_args"][2:6] == (
        119,
        51,
        "tasy-storage://bucket/manual.pdf?manual.pdf",
        "Manual revisado",
    )
    assert received["update_args"][6:] == ("2026-10-20", None, None, None)
    assert received["event"]["action"] == "occurrence_attachment_updated"


def test_delete_occurrence_attachment_checks_that_tasy_removed_it(monkeypatch):
    connection = FakeConnection()
    received = {}
    attachment = {"sequence": 51, "displayName": "Manual", "fileName": "manual.pdf"}
    monkeypatch.setattr(
        attachments_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )

    # The first read finds the attachment; the verification read must be empty.
    def list_attachments(*_):
        received["list_calls"] = received.get("list_calls", 0) + 1
        return [attachment] if received["list_calls"] == 1 else []

    monkeypatch.setattr(
        attachments_router, "get_occurrence_attachments", list_attachments
    )
    monkeypatch.setattr(
        attachments_router,
        "get_occurrence_attachment_path",
        lambda *_: "tasy-storage://bucket/manual.pdf?manual.pdf",
    )
    monkeypatch.setattr(
        attachments_router,
        "delete_tasy_occurrence_attachment",
        lambda *args: received.update(delete_args=args),
    )
    monkeypatch.setattr(
        attachments_router,
        "record_audit_event",
        lambda *args, **kwargs: received.update(event=kwargs),
    )

    with authenticated_client() as client:
        response = client.delete(
            "/occurrence-catalogs/119/attachments/51?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json() == {"deleted": True}
    assert received["delete_args"][2:] == (
        119,
        51,
        "tasy-storage://bucket/manual.pdf?manual.pdf",
    )
    assert received["event"]["action"] == "occurrence_attachment_deleted"
    assert connection.closed


def test_get_occurrence_attachment_content_rejects_a_sequence_from_another_occurrence(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(
        attachments_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        attachments_router, "get_occurrence_attachment_path", lambda *_: None
    )
    monkeypatch.setattr(
        attachments_router,
        "get_tasy_attachment",
        lambda *_: (_ for _ in ()).throw(AssertionError("storage must not be called")),
    )

    with authenticated_client() as client:
        response = client.get(
            "/occurrence-catalogs/119/attachments/51/content?connection=OPS_Projetos"
        )

    assert response.status_code == 404
    assert connection.closed


def test_get_occurrence_attachment_content_reads_storage_and_returns_inline_file(
    monkeypatch,
):
    connection = FakeConnection()
    events = []
    monkeypatch.setattr(
        attachments_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        attachments_router,
        "get_occurrence_attachment_path",
        lambda *_: "tasy-storage://bucket/file?manual.pdf",
    )
    monkeypatch.setattr(
        attachments_router,
        "get_tasy_attachment",
        lambda *_: (b"%PDF-file", "application/pdf"),
    )
    monkeypatch.setattr(
        attachments_router,
        "record_audit_event",
        lambda *args, **kwargs: events.append(kwargs),
    )

    with authenticated_client() as client:
        response = client.get(
            "/occurrence-catalogs/119/attachments/51/content?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.content == b"%PDF-file"
    assert response.headers["content-type"] == "application/pdf"
    assert (
        response.headers["content-disposition"] == "inline; filename*=UTF-8''manual.pdf"
    )
    assert events[0]["action"] == "occurrence_attachment_previewed"
    assert connection.closed


def test_download_occurrence_attachment_reads_storage_and_records_access(monkeypatch):
    connection = FakeConnection()
    events = []
    monkeypatch.setattr(
        attachments_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        attachments_router,
        "get_occurrence_attachment_path",
        lambda *_: "tasy-storage://bucket/file?manual.pdf",
    )
    monkeypatch.setattr(
        attachments_router,
        "download_tasy_attachment",
        lambda *_: (b"pdf-file", "manual.pdf"),
    )
    monkeypatch.setattr(
        attachments_router,
        "record_audit_event",
        lambda *args, **kwargs: events.append(kwargs),
    )

    with authenticated_client() as client:
        response = client.get(
            "/occurrence-catalogs/119/attachments/51/download?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.content == b"pdf-file"
    assert (
        'attachment; filename="manual.pdf"' in response.headers["content-disposition"]
    )
    assert events[0]["action"] == "occurrence_attachment_downloaded"
    assert connection.closed


@pytest.mark.parametrize(
    ("path", "payload"),
    [
        (
            "/occurrence-catalogs/0?connection=OPS_Projetos",
            {"occurrence_type": "A", "enabled": True},
        ),
        (
            "/occurrence-catalogs/119?connection=OPS_Projetos",
            {"occurrence_type": "X", "enabled": True},
        ),
        (
            "/occurrence-catalogs/119?connection=OPS_Projetos",
            {"occurrence_type": "A", "enabled": "sim"},
        ),
        ("/occurrence-catalogs/119?connection=OPS_Projetos", {"enabled": True}),
    ],
)
def test_save_rejects_invalid_path_or_payload(path, payload):
    with authenticated_client() as client:
        response = client.put(path, json=payload)

    assert response.status_code == 422
