from app.routers.audit.context import audit_account as account_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_get_audit_beneficiary_returns_data(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(account_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        account_router,
        "get_beneficiary_data",
        lambda *_: {"beneficiary": "Gabriella Silva", "codBeneficiario": "140208"},
    )

    with authenticated_client() as client:
        response = client.get("/audits/8338/beneficiary?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json()["beneficiary"] == "Gabriella Silva"
    assert connection.closed is True


def test_search_audit_beneficiaries_returns_suggestions(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(account_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        account_router,
        "search_beneficiaries",
        lambda _, name: [{"id": "18", "name": f"{name} Souza"}],
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/beneficiary-search?connection=OPS_Projetos&name=Anne"
        )

    assert response.status_code == 200
    assert response.json() == [{"id": "18", "name": "Anne Souza"}]


def test_get_audit_beneficiary_returns_404_when_not_found(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(account_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(account_router, "get_beneficiary_data", lambda *_: None)

    with authenticated_client() as client:
        response = client.get("/audits/8332/beneficiary?connection=OPS_Projetos")

    assert response.status_code == 404
    assert response.json()["detail"] == "Beneficiário não encontrado para a análise"


def test_get_audit_billing_batch_data_returns_data(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(account_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        account_router,
        "get_billing_batch_data",
        lambda *_: {"batchNumber": "690", "registrationUser": "Operador Cadastro"},
    )

    with authenticated_client() as client:
        response = client.get("/audits/8338/billing-batch-data?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json()["registrationUser"] == "Operador Cadastro"


def test_get_audit_billing_batch_data_returns_404_when_not_found(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(account_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(account_router, "get_billing_batch_data", lambda *_: None)

    with authenticated_client() as client:
        response = client.get("/audits/8338/billing-batch-data?connection=OPS_Projetos")

    assert response.status_code == 404
    assert response.json()["detail"] == (
        "Lote de faturamento não encontrado para a análise"
    )
