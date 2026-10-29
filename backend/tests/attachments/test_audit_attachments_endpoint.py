from fastapi import HTTPException

from app.routers.attachments import analysis as attachments_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_list_attachments_returns_data_and_closes_connection(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(attachments_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(attachments_router, "get_audit_attachments", lambda *_: [{"sequence": 44}])

    with authenticated_client() as client:
        response = client.get("/audits/9885/attachments?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [{"sequence": 44}]
    assert connection.closed


def test_add_attachment_sanitizes_file_and_confirms_created_record(monkeypatch):
    connections = [FakeConnection(), FakeConnection()]
    monkeypatch.setattr(attachments_router, "managed_user_connection", as_managed_connection(lambda *_: connections.pop(0)))
    monkeypatch.setattr(attachments_router, "ensure_audit_route_editable", lambda *_: None)
    add_calls = []
    monkeypatch.setattr(attachments_router, "add_tasy_attachment", lambda *args: add_calls.append(args) or 51)
    monkeypatch.setattr(attachments_router, "get_audit_attachments", lambda *_: [{"sequence": 51, "fileName": "Screenshot.png"}])

    with authenticated_client() as client:
        response = client.post(
            "/audits/9885/attachments?connection=OPS_Projetos",
            files={"file": (r"C:\fakepath\Screenshot.png", b"image data", "image/png")},
        )

    assert response.status_code == 201
    assert response.json()["sequence"] == 51
    assert add_calls[0][2:] == (9885, "Screenshot.png", "image/png", b"image data")
    assert len(connections) == 0


def test_add_attachment_rejects_empty_filename_and_empty_file(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(attachments_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(attachments_router, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(attachments_router, "add_tasy_attachment", lambda *_: (_ for _ in ()).throw(AssertionError()))

    with authenticated_client() as client:
        missing_name = client.post("/audits/9885/attachments?connection=OPS_Projetos", files={"file": ("", b"data")})
        empty_file = client.post("/audits/9885/attachments?connection=OPS_Projetos", files={"file": ("x.png", b"")})

    assert missing_name.status_code == 422
    assert empty_file.status_code == 422
    assert connection.closed


def test_add_attachment_checks_size_and_audit_editability(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(attachments_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(attachments_router, "MAX_ATTACHMENT_UPLOAD_BYTES", 2)
    monkeypatch.setattr(attachments_router, "ensure_audit_route_editable", lambda *_: None)
    with authenticated_client() as client:
        response = client.post("/audits/9885/attachments?connection=OPS_Projetos", files={"file": ("x.png", b"123")})
    assert response.status_code == 413
    assert connection.closed

    monkeypatch.setattr(attachments_router, "MAX_ATTACHMENT_UPLOAD_BYTES", 25 * 1024 * 1024)
    monkeypatch.setattr(attachments_router, "ensure_audit_route_editable", lambda *_: (_ for _ in ()).throw(HTTPException(409, "finalizada")))
    with authenticated_client() as client:
        response = client.post("/audits/9885/attachments?connection=OPS_Projetos", files={"file": ("x.png", b"123")})
    assert response.status_code == 409


def test_add_attachment_returns_error_if_tasy_does_not_confirm(monkeypatch):
    connections = [FakeConnection(), FakeConnection()]
    monkeypatch.setattr(attachments_router, "managed_user_connection", as_managed_connection(lambda *_: connections.pop(0)))
    monkeypatch.setattr(attachments_router, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(attachments_router, "add_tasy_attachment", lambda *_: 51)
    monkeypatch.setattr(attachments_router, "get_audit_attachments", lambda *_: [])
    with authenticated_client() as client:
        response = client.post("/audits/9885/attachments?connection=OPS_Projetos", files={"file": ("x.png", b"123")})
    assert response.status_code == 502
    assert response.json()["detail"] == "O Tasy não confirmou a gravação do anexo na análise."


def test_content_and_download_require_attachment_path_and_return_safe_headers(monkeypatch):
    connections = [FakeConnection(), FakeConnection()]
    monkeypatch.setattr(attachments_router, "managed_user_connection", as_managed_connection(lambda *_: connections.pop(0)))
    monkeypatch.setattr(attachments_router, "get_audit_attachment_path", lambda *_: "tasy-storage://bucket/x.png?São%20João.png")
    monkeypatch.setattr(attachments_router, "get_tasy_attachment", lambda *_: (b"image", "image/png"))
    monkeypatch.setattr(attachments_router, "download_tasy_attachment", lambda *_: (b"file", "São João.png"))

    with authenticated_client() as client:
        content = client.get("/audits/9885/attachments/44/content?connection=OPS_Projetos")
        download = client.get("/audits/9885/attachments/44/download?connection=OPS_Projetos")

    assert content.status_code == 200
    assert content.headers["content-type"] == "image/png"
    assert content.headers["x-content-type-options"] == "nosniff"
    assert "filename*=UTF-8''" in content.headers["content-disposition"]
    assert download.content == b"file"
    assert download.headers["content-disposition"].startswith("attachment;")
    assert "filename*=UTF-8''S%C3%A3o%20Jo%C3%A3o.png" in download.headers["content-disposition"]


def test_content_and_download_return_not_found_when_sequence_does_not_belong(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(attachments_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(attachments_router, "get_audit_attachment_path", lambda *_: None)
    with authenticated_client() as client:
        content = client.get("/audits/9885/attachments/44/content?connection=OPS_Projetos")
        download = client.get("/audits/9885/attachments/44/download?connection=OPS_Projetos")
    assert content.status_code == 404
    assert download.status_code == 404
    assert connection.closed


def test_delete_attachment_verifies_and_deletes_record_without_storage_path(monkeypatch):
    connections = [FakeConnection(), FakeConnection()]
    monkeypatch.setattr(attachments_router, "managed_user_connection", as_managed_connection(lambda *_: connections.pop(0)))
    monkeypatch.setattr(attachments_router, "ensure_audit_route_editable", lambda *_: None)
    list_calls = iter([[{"sequence": 44}], []])
    monkeypatch.setattr(attachments_router, "get_audit_attachments", lambda *_: next(list_calls))
    monkeypatch.setattr(attachments_router, "get_audit_attachment_path", lambda *_: None)
    deleted = []
    monkeypatch.setattr(attachments_router, "delete_tasy_attachment", lambda *args: deleted.append(args))

    with authenticated_client() as client:
        response = client.delete("/audits/9885/attachments/44?connection=OPS_Projetos")
    assert response.status_code == 200
    assert response.json() == {"deleted": True}
    assert deleted[0][2:] == (9885, 44, None)


def test_delete_attachment_returns_not_found_and_unconfirmed_delete(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(attachments_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(attachments_router, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(attachments_router, "get_audit_attachments", lambda *_: [])
    monkeypatch.setattr(attachments_router, "get_audit_attachment_path", lambda *_: None)
    with authenticated_client() as client:
        response = client.delete("/audits/9885/attachments/44?connection=OPS_Projetos")
    assert response.status_code == 404
    assert connection.closed

    connections = [FakeConnection(), FakeConnection()]
    monkeypatch.setattr(attachments_router, "managed_user_connection", as_managed_connection(lambda *_: connections.pop(0)))
    monkeypatch.setattr(attachments_router, "get_audit_attachments", lambda *_: [{"sequence": 44}])
    monkeypatch.setattr(attachments_router, "get_audit_attachment_path", lambda *_: None)
    monkeypatch.setattr(attachments_router, "delete_tasy_attachment", lambda *_: None)
    with authenticated_client() as client:
        response = client.delete("/audits/9885/attachments/44?connection=OPS_Projetos")
    assert response.status_code == 502
