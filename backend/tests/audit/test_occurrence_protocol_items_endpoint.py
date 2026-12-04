import pytest
from fastapi import HTTPException

from app.routers.attachments import occurrence_preview
from app.routers.audit.items import audit_protocol_items as router
from tests.audit_endpoint_helpers import FakeConnection, as_managed_connection



def test_get_protocol_item_index_uses_authenticated_connection_and_closes_it(
    monkeypatch,
):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_protocol_occurrence_item_index",
        lambda db: (
            received.update(connection=db)
            or [{"sequence": 12, "code": "PROTO-12", "rules": [], "attachments": []}]
        ),
    )

    response = router.get_occurrence_protocol_items_route(
        connection="OPS_Projetos",
        session={"username": "t3076"},
    )

    assert response == [
        {"sequence": 12, "code": "PROTO-12", "rules": [], "attachments": []}
    ]
    assert received == {"connection": connection}
    assert connection.closed is True


def test_get_protocol_item_duplicates_uses_authenticated_connection(monkeypatch):
    connection = FakeConnection()
    received = {}
    expected = [{"sequence": 12, "code": "PROTO-12", "items": []}]
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_protocol_item_duplicates",
        lambda db, sequence: (received.update(connection=db, sequence=sequence) or expected),
    )

    response = router.get_occurrence_protocol_item_duplicates_route(
        occurrence_sequence=12,
        connection="OPS_Projetos",
        session={"username": "t3076"},
    )

    assert response == expected
    assert received == {"connection": connection, "sequence": 12}
    assert connection.closed


def test_get_protocol_item_duplicates_translates_missing_occurrence(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_protocol_item_duplicates",
        lambda *_: (_ for _ in ()).throw(LookupError("Ocorrência não encontrada.")),
    )

    with pytest.raises(HTTPException) as error:
        router.get_occurrence_protocol_item_duplicates_route(
            occurrence_sequence=12,
            connection="OPS_Projetos",
            session={"username": "t3076"},
        )

    assert error.value.status_code == 404
    assert error.value.detail == "Ocorrência não encontrada."
    assert connection.closed


def test_preview_protocol_attachment_reads_storage_and_records_access(monkeypatch):
    connection = FakeConnection()
    events = []
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_occurrence_attachment_path",
        lambda *_: "tasy-storage://bucket/file?protocolo.png",
    )
    monkeypatch.setattr(
        occurrence_preview,
        "get_tasy_attachment",
        lambda *_: (b"image-file", "image/png"),
    )
    monkeypatch.setattr(occurrence_preview, "get_attachment_file_name", lambda _: "protocolo.png")
    monkeypatch.setattr(
        occurrence_preview,
        "record_audit_event",
        lambda *args, **kwargs: events.append(kwargs),
    )

    response = router.get_occurrence_protocol_attachment_content_route(
        occurrence_sequence=119,
        attachment_sequence=51,
        connection="OPS_Projetos",
        session={"username": "t3076"},
    )

    assert response.status_code == 200
    assert response.body == b"image-file"
    assert response.media_type == "image/png"
    assert "inline; filename*=UTF-8''protocolo.png" == response.headers["content-disposition"]
    assert events[0]["action"] == "occurrence_attachment_previewed"
    assert connection.closed


@pytest.mark.parametrize(
    "route_name",
    [
        "get_occurrence_protocol_attachment_content_route",
        "download_occurrence_protocol_attachment_route",
    ],
)
def test_attachment_routes_return_404_when_attachment_is_missing(monkeypatch, route_name):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(router, "get_occurrence_attachment_path", lambda *_: None)
    route = getattr(router, route_name)

    with pytest.raises(HTTPException) as error:
        route(
            occurrence_sequence=119,
            attachment_sequence=51,
            connection="OPS_Projetos",
            session={"username": "t3076"},
        )

    assert error.value.status_code == 404
    assert error.value.detail == "Anexo não encontrado nesta ocorrência."
    assert connection.closed


def test_download_protocol_attachment_reads_storage_and_records_access(monkeypatch):
    connection = FakeConnection()
    events = []
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_occurrence_attachment_path",
        lambda *_: "tasy-storage://bucket/file?manual.xlsx",
    )
    monkeypatch.setattr(
        router,
        "download_tasy_attachment",
        lambda *_: (b"excel-file", "manual.xlsx"),
    )
    monkeypatch.setattr(
        router,
        "record_audit_event",
        lambda *args, **kwargs: events.append(kwargs),
    )

    response = router.download_occurrence_protocol_attachment_route(
        occurrence_sequence=119,
        attachment_sequence=51,
        connection="OPS_Projetos",
        session={"username": "t3076"},
    )

    assert response.status_code == 200
    assert response.body == b"excel-file"
    assert (
        'attachment; filename="manual.xlsx"' in response.headers["content-disposition"]
    )
    assert events[0]["action"] == "occurrence_attachment_downloaded"
    assert connection.closed
