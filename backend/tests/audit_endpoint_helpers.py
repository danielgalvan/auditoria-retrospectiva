"""Utilitários compartilhados pelos testes de endpoints de auditoria."""

from contextlib import contextmanager

from fastapi.testclient import TestClient

from app.security.catalog_access import require_profile_catalog_access
from app.security.session import require_authenticated_connection
from app.main import app


class FakeConnection:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


@contextmanager
def authenticated_client(**session_overrides):
    session = {
        "connection": "OPS_Projetos",
        "username": "t3076",
        "audit_search_transaction_id": 2406,
        "audit_billing_transaction_id": 2077,
        **session_overrides,
    }
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    app.dependency_overrides[require_profile_catalog_access] = lambda: session
    try:
        with TestClient(app) as client:
            yield client
    finally:
        app.dependency_overrides.clear()


def as_managed_connection(connection_factory):
    """Adapta uma conexão fake para o escopo gerenciado usado pelas rotas."""
    def managed(*args, **kwargs):
        @contextmanager
        def scope():
            connection = connection_factory(*args, **kwargs)
            try:
                yield connection
            finally:
                close = getattr(connection, "close", None)
                if callable(close):
                    close()

        return scope()

    return managed
