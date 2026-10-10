import pytest
from fastapi import HTTPException
from starlette.requests import Request

from app.security import catalog_access
from tests.audit_endpoint_helpers import FakeConnection


def test_catalog_access_allows_authenticated_users_during_bootstrap(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(catalog_access, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        catalog_access,
        "get_profile_catalog_access",
        lambda *_: {"bootstrapMode": True, "canManage": True},
    )
    request = Request({"type": "http", "query_string": b"connection=OPS_Projetos"})
    session = {"username": "u1", "profile_code": 12}

    assert catalog_access.require_profile_catalog_access(request, session) is session
    assert connection.closed is True


def test_catalog_access_rejects_non_manager_after_setup(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(catalog_access, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        catalog_access,
        "get_profile_catalog_access",
        lambda *_: {"bootstrapMode": False, "canManage": False},
    )
    request = Request({"type": "http", "query_string": b"connection=OPS_Projetos"})

    with pytest.raises(HTTPException) as error:
        catalog_access.require_profile_catalog_access(
            request, {"username": "u1", "profile_code": 12}
        )

    assert error.value.status_code == 403
    assert connection.closed is True
