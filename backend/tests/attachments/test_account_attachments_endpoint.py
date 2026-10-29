from app.routers.attachments import account as account_attachments_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_list_account_attachments_returns_data_and_closes_connection(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        account_attachments_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        account_attachments_router,
        "get_account_attachments",
        lambda *_: [{"sequence": 61, "accountNumber": "13470"}],
    )

    with authenticated_client() as client:
        response = client.get("/audits/9885/account-attachments?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [{"sequence": 61, "accountNumber": "13470"}]
    assert connection.closed


def test_preview_account_attachment_returns_safe_inline_response(monkeypatch):
    connection = FakeConnection()
    events = []
    monkeypatch.setattr(
        account_attachments_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        account_attachments_router,
        "get_account_attachment_path",
        lambda *_: "storage://bucket/document?filename=Conta%20medica.pdf",
    )
    monkeypatch.setattr(
        account_attachments_router,
        "get_tasy_attachment",
        lambda *_: (b"%PDF content", "application/pdf"),
    )
    monkeypatch.setattr(
        account_attachments_router,
        "record_audit_event",
        lambda *args, **kwargs: events.append((args, kwargs)),
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/9885/account-attachments/61/content?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.content == b"%PDF content"
    assert response.headers["content-type"] == "application/pdf"
    assert response.headers["content-disposition"] == (
        "inline; filename*=UTF-8''Conta%20medica.pdf"
    )
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["cache-control"] == "no-store"
    assert connection.closed
    assert events[0][1]["action"] == "account_attachment_previewed"
    assert events[0][1]["details"] == {"file_extension": "pdf"}


def test_download_account_attachment_returns_file_and_records_access(monkeypatch):
    connection = FakeConnection()
    events = []
    monkeypatch.setattr(
        account_attachments_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        account_attachments_router,
        "get_account_attachment_path",
        lambda *_: "storage://bucket/document",
    )
    monkeypatch.setattr(
        account_attachments_router,
        "download_tasy_attachment",
        lambda *_: (b"file contents", "Relatorio.pdf"),
    )
    monkeypatch.setattr(
        account_attachments_router,
        "record_audit_event",
        lambda *args, **kwargs: events.append((args, kwargs)),
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/9885/account-attachments/61/download?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.content == b"file contents"
    assert response.headers["content-disposition"].startswith(
        'attachment; filename="Relatorio.pdf";'
    )
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["cache-control"] == "no-store"
    assert connection.closed
    assert events[0][1]["action"] == "account_attachment_download_requested"
    assert events[0][1]["details"] == {"file_extension": "pdf"}


def test_account_attachment_content_and_download_return_not_found_outside_analysis(
    monkeypatch,
):
    connection_instances = [FakeConnection(), FakeConnection()]
    connections = iter(connection_instances)
    monkeypatch.setattr(
        account_attachments_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: next(connections)),
    )
    monkeypatch.setattr(
        account_attachments_router, "get_account_attachment_path", lambda *_: None
    )
    monkeypatch.setattr(
        account_attachments_router,
        "get_tasy_attachment",
        lambda *_: (_ for _ in ()).throw(AssertionError("storage should not be queried")),
    )
    monkeypatch.setattr(
        account_attachments_router,
        "download_tasy_attachment",
        lambda *_: (_ for _ in ()).throw(AssertionError("storage should not be queried")),
    )

    with authenticated_client() as client:
        content = client.get(
            "/audits/9885/account-attachments/61/content?connection=OPS_Projetos"
        )
        download = client.get(
            "/audits/9885/account-attachments/61/download?connection=OPS_Projetos"
        )

    assert content.status_code == 404
    assert download.status_code == 404
    assert content.json()["detail"] == "Anexo não encontrado nas contas desta análise."
    assert all(connection.closed for connection in connection_instances)
