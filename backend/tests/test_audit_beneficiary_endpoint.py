import pytest
from fastapi.testclient import TestClient

from app.auth import require_authenticated_connection
from app.main import app
from app.routers import audits as audit_model


class FakeConnection:
    def __init__(self):
        self.closed = False

    def cursor(self):
        return FakeCursor()

    def close(self):
        self.closed = True


class FakeCursor:
    def var(self, _type):
        output = type("Output", (), {})()
        output.getvalue = lambda: output.value
        return output

    def callproc(self, _name, parameters):
        output = parameters[-1]
        output.value = type("Result", (), {"fetchone": lambda _: ("Em auditoria", "A", None, None, "t3590", None, None, "S", None, "N", "", "", "N"), "close": lambda _: None})()

    def execute(self, *_args, **_kwargs):
        pass

    def close(self):
        pass


@pytest.fixture
def client():
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3076",
        "audit_search_transaction_id": 2406,
        "audit_billing_transaction_id": 2077,
    }
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_get_audit_beneficiary_returns_data(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "get_beneficiary_data",
        lambda *_: {
            "beneficiary": "Gabriella Silva",
            "codBeneficiario": "140208",
            "age": "32 anos",
            "gender": "Feminino",
            "accommodationType": "Individual",
        },
    )

    response = client.get("/audits/8338/beneficiary?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json()["beneficiary"] == "Gabriella Silva"
    assert connection.closed is True


def test_search_audit_beneficiaries_returns_suggestions(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "search_beneficiaries",
        lambda _, name: [{"id": "18", "name": f"{name} Souza"}],
    )

    response = client.get("/audits/beneficiary-search?connection=OPS_Projetos&name=Anne")

    assert response.status_code == 200
    assert response.json() == [{"id": "18", "name": "Anne Souza"}]
    assert connection.closed is True


def test_get_audit_beneficiary_returns_404_when_not_found(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "get_beneficiary_data", lambda *_: None)

    response = client.get("/audits/8332/beneficiary?connection=OPS_Projetos")

    assert response.status_code == 404
    assert response.json()["detail"] == "Beneficiário não encontrado para a análise"
    assert connection.closed is True


def test_get_audit_technical_details_returns_data(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "get_audit_technical_data",
        lambda *_: {"auditNumber": 8338, "amountPresented": "R$ 1.811,06"},
    )

    response = client.get("/audits/8338/technical-data?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json()["amountPresented"] == "R$ 1.811,06"
    assert connection.closed is True


def test_billing_items_returns_409_when_analysis_is_only_temporary(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "has_billing_items_source", lambda *_: False)
    monkeypatch.setattr(
        audit_model,
        "activate_billing_items",
        lambda *_: pytest.fail("A procedure não deve ser chamada para análise temporária"),
    )

    response = client.get("/audits/9817/billing-items?connection=OPS_Projetos")

    assert response.status_code == 409
    assert response.json()["detail"] == (
        "Itens faturados indisponíveis: a análise ainda não foi persistida na conta médica."
    )
    assert connection.closed is True


def test_billing_items_loads_details_only_when_requested_and_reuses_transaction(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "has_billing_items_source", lambda *_: True)
    monkeypatch.setattr(
        audit_model,
        "activate_billing_items",
        lambda *_: pytest.fail("A transação existente deve ser reutilizada"),
    )
    monkeypatch.setattr(audit_model, "get_billing_items", lambda *_: [{"number": "12510"}])
    monkeypatch.setattr(audit_model, "get_billing_general_items", lambda *_: [{"id": "1"}])
    monkeypatch.setattr(audit_model, "get_billing_header_data", lambda *_: {"billingType": "Total"})
    monkeypatch.setattr(audit_model, "record_log", lambda *_: None)
    monkeypatch.setattr(audit_model, "schedule_endpoint_metric", lambda *_args, **_kwargs: None)

    response = client.get(
        "/audits/9817/billing-items?connection=OPS_Projetos"
        "&include_general_items=true&transaction_id=2077"
    )

    assert response.status_code == 200
    assert response.json() == {
        "transactionId": 2077,
        "items": [{"number": "12510"}],
        "generalItems": [{"id": "1"}],
        "includesGeneralItems": True,
        "header": {"billingType": "Total"},
    }
    assert connection.closed is True


def test_billing_items_rejects_a_transaction_from_another_session(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "has_billing_items_source", lambda *_: True)
    monkeypatch.setattr(audit_model, "schedule_endpoint_metric", lambda *_args, **_kwargs: None)

    response = client.get(
        "/audits/9817/billing-items?connection=OPS_Projetos&transaction_id=2078"
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "A transação de itens faturados não pertence à sessão atual."
    assert connection.closed is True


def test_get_authorizations_uses_the_selected_guide(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "get_audit_authorizations",
        lambda _, guide: received.update(guide=guide)
        or [{"guideNumber": "330", "requestNumber": "1668"}],
    )

    response = client.get(
        "/audits/9795/authorizations?nr_seq_guia=330&connection=OPS_Projetos"
    )

    assert response.status_code == 200
    assert response.json() == [{"guideNumber": "330", "requestNumber": "1668"}]
    assert received == {"guide": 330}
    assert connection.closed is True


def test_get_occurrences_materializes_the_selected_account(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "activate_audit_occurrences",
        lambda _, analysis, account, username: received.update(
            analysis=analysis, account=account, username=username
        ),
    )
    monkeypatch.setattr(
        audit_model,
        "get_audit_occurrences",
        lambda _, analysis, account: [{"status": "Pendente", "description": "Teste"}],
    )

    response = client.get("/audits/1726/occurrences?nr_seq_conta=1992&connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == {"occurrences": [{"status": "Pendente", "description": "Teste"}]}
    assert received == {"analysis": 1726, "account": 1992, "username": "t3076"}
    assert connection.closed is True


def test_get_authorizations_resolves_the_guide_from_the_selected_account(
    client, monkeypatch
):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "get_account_guide_number", lambda *_: 330)
    monkeypatch.setattr(
        audit_model, "get_audit_authorizations", lambda _, guide: [{"guideNumber": str(guide)}]
    )

    response = client.get(
        "/audits/9795/authorizations?nr_seq_conta=12890&connection=OPS_Projetos"
    )

    assert response.status_code == 200
    assert response.json() == [{"guideNumber": "330"}]


def test_get_protocol_uses_the_selected_protocol(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "get_audit_protocol",
        lambda _, protocol: {"protocolNumber": str(protocol), "provider": "Prestador"},
    )

    response = client.get(
        "/audits/9795/protocol?nr_seq_protocolo=1527&connection=OPS_Projetos"
    )

    assert response.status_code == 200
    assert response.json() == {"protocolNumber": "1527", "provider": "Prestador"}
    assert connection.closed is True


def test_get_audits_passes_the_audit_number_filter(client, monkeypatch):
    connection = FakeConnection()
    logged_events = []
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "record_log", lambda *args: logged_events.append(args))
    monkeypatch.setattr(
        audit_model,
        "get_audit_list_data",
        lambda _, nr_seq_analise, guide_type, audit_status, auditor_responsibility, current_username, responsible_group, batch_number, batch_protocol, provider_name, **kwargs: [{
            "nrSeqAnalise": nr_seq_analise,
            "guideType": guide_type,
            "auditorResponsibility": auditor_responsibility,
            "currentUsername": current_username,
            "responsibleGroup": responsible_group,
        }],
    )

    response = client.get("/audits/?connection=OPS_Projetos&nr_seq_analise=9145")

    assert response.status_code == 200
    assert response.json() == [{
        "nrSeqAnalise": 9145,
        "guideType": None,
        "auditorResponsibility": "all",
        "currentUsername": "t3076",
        "responsibleGroup": None,
    }]
    assert connection.closed is True
    assert logged_events[0][0:3] == (
        "query",
        "audit_list_query",
        "Consulta de auditorias executada.",
    )
    assert logged_events[0][3]["parameters"] == {
        "nr_seq_analise": 9145,
        "guide_type": None,
        "audit_status": None,
        "auditor_responsibility": "all",
        "current_username": "t3076",
        "responsible_group": None,
        "batch_number": None,
            "batch_protocol": None,
            "provider_name": None,
            "original_value_from": None,
            "original_value_to": None,
            "date_filter": None,
            "date_from": None,
            "date_to": None,
            "beneficiary_code": None,
            "beneficiary_name": None,
            "operator_guide": None,
            "release_audit_alert": False,
            "analysis_origin": None,
    }
    assert logged_events[0][3]["resultCount"] == 1
    assert logged_events[0][3]["queryStrategy"] == "INTERFACE_AUDITORIA_LISTAGEM_PCK.OBTER"


def test_get_audits_passes_the_mine_responsibility_filter(client, monkeypatch):
    connection = FakeConnection()
    received_parameters = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "record_log", lambda *_: None)
    monkeypatch.setattr(
        audit_model,
        "get_audit_list_data",
        lambda _, nr_seq_analise, guide_type, audit_status, auditor_responsibility, current_username, responsible_group, batch_number, batch_protocol, provider_name, **kwargs: received_parameters.update({
            "nr_seq_analise": nr_seq_analise,
            "guide_type": guide_type,
            "audit_status": audit_status,
            "auditor_responsibility": auditor_responsibility,
            "current_username": current_username,
            "responsible_group": responsible_group,
            "batch_number": batch_number,
            "batch_protocol": batch_protocol,
            "provider_name": provider_name,
        }) or [],
    )

    response = client.get("/audits/?connection=OPS_Projetos&auditor_responsibility=mine")

    assert response.status_code == 200
    assert received_parameters == {
        "nr_seq_analise": None,
        "guide_type": None,
        "audit_status": None,
        "auditor_responsibility": "mine",
        "current_username": "t3076",
        "responsible_group": None,
        "batch_number": None,
        "batch_protocol": None,
        "provider_name": None,
    }


def test_get_audits_passes_the_guide_type_filter(client, monkeypatch):
    connection = FakeConnection()
    received_parameters = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "record_log", lambda *_: None)
    monkeypatch.setattr(
        audit_model,
        "get_audit_list_data",
        lambda _, nr_seq_analise, guide_type, audit_status, auditor_responsibility, current_username, responsible_group, batch_number, batch_protocol, provider_name, **kwargs: received_parameters.update({
            "nr_seq_analise": nr_seq_analise,
            "guide_type": guide_type,
            "audit_status": audit_status,
            "auditor_responsibility": auditor_responsibility,
            "current_username": current_username,
            "responsible_group": responsible_group,
            "batch_number": batch_number,
            "batch_protocol": batch_protocol,
            "provider_name": provider_name,
        }) or [],
    )

    response = client.get("/audits/?connection=OPS_Projetos&guide_type=Guia%20de%20SP%2FSADT")

    assert response.status_code == 200
    assert received_parameters["guide_type"] == "Guia de SP/SADT"


def test_get_audits_passes_the_responsible_group_filter(client, monkeypatch):
    connection = FakeConnection()
    received_parameters = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "record_log", lambda *_: None)
    monkeypatch.setattr(
        audit_model,
        "get_audit_list_data",
        lambda _, nr_seq_analise, guide_type, audit_status, auditor_responsibility, current_username, responsible_group, batch_number, batch_protocol, provider_name, **kwargs: received_parameters.update({
            "responsible_group": responsible_group,
        }) or [],
    )

    response = client.get("/audits/?connection=OPS_Projetos&responsible_group=151")

    assert response.status_code == 200
    assert received_parameters == {"responsible_group": 151}


def test_get_audits_passes_the_status_filter(client, monkeypatch):
    connection = FakeConnection()
    received_parameters = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "record_log", lambda *_: None)
    monkeypatch.setattr(
        audit_model,
        "get_audit_list_data",
        lambda _, nr_seq_analise, guide_type, audit_status, auditor_responsibility, current_username, responsible_group, batch_number, batch_protocol, provider_name, **kwargs: received_parameters.update({
            "audit_status": audit_status,
        }) or [],
    )

    response = client.get("/audits/?connection=OPS_Projetos&audit_status=Em%20auditoria")

    assert response.status_code == 200
    assert received_parameters == {"audit_status": "Em auditoria"}


def test_get_audits_passes_the_batch_number_filter(client, monkeypatch):
    connection = FakeConnection()
    received_parameters = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "record_log", lambda *_: None)
    monkeypatch.setattr(
        audit_model,
        "get_audit_list_data",
        lambda _, nr_seq_analise, guide_type, audit_status, auditor_responsibility, current_username, responsible_group, batch_number, batch_protocol, provider_name, **kwargs: received_parameters.update({
            "batch_number": batch_number,
        }) or [],
    )

    response = client.get("/audits/?connection=OPS_Projetos&batch_number=772")

    assert response.status_code == 200
    assert received_parameters == {"batch_number": 772}


def test_get_audits_passes_the_batch_protocol_filter(client, monkeypatch):
    connection = FakeConnection()
    received_parameters = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "record_log", lambda *_: None)
    monkeypatch.setattr(
        audit_model,
        "get_audit_list_data",
        lambda _, nr_seq_analise, guide_type, audit_status, auditor_responsibility, current_username, responsible_group, batch_number, batch_protocol, provider_name, **kwargs: received_parameters.update({
            "batch_protocol": batch_protocol,
        }) or [],
    )

    response = client.get("/audits/?connection=OPS_Projetos&batch_protocol=1001")

    assert response.status_code == 200
    assert received_parameters == {"batch_protocol": 1001}


def test_get_audits_passes_the_provider_name_filter(client, monkeypatch):
    connection = FakeConnection()
    received_parameters = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "record_log", lambda *_: None)
    monkeypatch.setattr(
        audit_model,
        "get_audit_list_data",
        lambda _, nr_seq_analise, guide_type, audit_status, auditor_responsibility, current_username, responsible_group, batch_number, batch_protocol, provider_name, **kwargs: received_parameters.update({
            "provider_name": provider_name,
        }) or [],
    )

    response = client.get("/audits/?connection=OPS_Projetos&provider_name=Hospital")

    assert response.status_code == 200
    assert received_parameters == {"provider_name": "Hospital"}


def test_get_audits_passes_the_original_value_range_filters(client, monkeypatch):
    connection = FakeConnection()
    received_parameters = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "record_log", lambda *_: None)
    monkeypatch.setattr(
        audit_model,
        "get_audit_list_data",
        lambda *_, **kwargs: received_parameters.update(kwargs) or [],
    )

    response = client.get(
        "/audits/?connection=OPS_Projetos&original_value_from=1000.5&original_value_to=5000"
    )

    assert response.status_code == 200
    assert received_parameters == {
        "original_value_from": 1000.5,
        "original_value_to": 5000.0,
        "date_filter": None,
        "date_from": None,
        "date_to": None,
        "beneficiary_code": None,
        "beneficiary_name": None,
        "operator_guide": None,
        "release_audit_alert": False,
        "analysis_origin": None,
    }


def test_get_audits_passes_the_date_range_filter(client, monkeypatch):
    connection = FakeConnection()
    received_parameters = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "record_log", lambda *_: None)
    monkeypatch.setattr(
        audit_model,
        "get_audit_list_data",
        lambda *_, **kwargs: received_parameters.update(kwargs) or [],
    )

    response = client.get(
        "/audits/?connection=OPS_Projetos&date_filter=receivedDate&date_from=2026-08-01&date_to=2026-08-31"
    )

    assert response.status_code == 200
    assert received_parameters == {
        "date_filter": "receivedDate",
        "date_from": datetime(2026, 8, 1).date(),
        "date_to": datetime(2026, 8, 31).date(),
        "original_value_from": None,
        "original_value_to": None,
        "beneficiary_code": None,
        "beneficiary_name": None,
        "operator_guide": None,
        "release_audit_alert": False,
        "analysis_origin": None,
    }


def test_get_audits_passes_beneficiary_and_operator_guide_filters(client, monkeypatch):
    connection = FakeConnection()
    received_parameters = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "record_log", lambda *_: None)
    monkeypatch.setattr(
        audit_model,
        "get_audit_list_data",
        lambda *_, **kwargs: received_parameters.update(kwargs) or [],
    )

    response = client.get(
        "/audits/?connection=OPS_Projetos&beneficiary_code=287&beneficiary_name=Maria&operator_guide=220"
    )

    assert response.status_code == 200
    assert received_parameters["beneficiary_code"] == 287
    assert received_parameters["beneficiary_name"] == "Maria"
    assert received_parameters["operator_guide"] == "220"


def test_get_audits_passes_the_release_audit_alert_filter(client, monkeypatch):
    connection = FakeConnection()
    received_parameters = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "record_log", lambda *_: None)
    monkeypatch.setattr(
        audit_model,
        "get_audit_list_data",
        lambda *_, **kwargs: received_parameters.update(kwargs) or [],
    )

    response = client.get("/audits/?connection=OPS_Projetos&release_audit_alert=true")

    assert response.status_code == 200
    assert received_parameters["release_audit_alert"] is True


def test_get_audits_passes_the_analysis_origin_filter(client, monkeypatch):
    connection = FakeConnection()
    received_parameters = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "record_log", lambda *_: None)
    monkeypatch.setattr(
        audit_model,
        "get_audit_list_data",
        lambda *_, **kwargs: received_parameters.update(kwargs) or [],
    )

    response = client.get("/audits/?connection=OPS_Projetos&analysis_origin=Contas%20de%20interc%C3%A2mbio")

    assert response.status_code == 200
    assert received_parameters["analysis_origin"] == "Contas de intercâmbio"


def test_get_audit_responsible_groups_uses_the_session_establishment(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "get_responsible_groups",
        lambda _, establishment: [{"id": 151, "name": f"Grupo {establishment}"}],
    )

    response = client.get("/audits/responsible-groups?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [{"id": 151, "name": "Grupo 1"}]
    assert connection.closed is True


def test_search_account_cids_uses_the_term_informed_by_the_user(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "search_cids",
        lambda _, term: [{"code": "Z479", "description": term}],
    )

    response = client.get("/audits/cid-search?connection=OPS_Projetos&term=ortopedico")

    assert response.status_code == 200
    assert response.json() == [{"code": "Z479", "description": "ortopedico"}]
    assert connection.closed is True


def test_get_audit_billing_batch_data_returns_data(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "get_billing_batch_data",
        lambda *_: {"batchNumber": "690", "registrationUser": "Operador Cadastro"},
    )

    response = client.get("/audits/8338/billing-batch-data?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json()["registrationUser"] == "Operador Cadastro"
    assert connection.closed is True


def test_get_audit_billing_batch_data_returns_404_when_not_found(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "get_billing_batch_data", lambda *_: None)

    response = client.get("/audits/8338/billing-batch-data?connection=OPS_Projetos")

    assert response.status_code == 404
    assert response.json()["detail"] == "Lote de faturamento não encontrado para a análise"
    assert connection.closed is True


def test_update_audited_cid_persists_it_in_the_selected_account(client, monkeypatch):
    connection = FakeConnection()
    received_parameters = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "update_account_audited_cid",
        lambda _, audit_number, account_number, cid, username: received_parameters.update(
            audit_number=audit_number,
            account_number=account_number,
            cid=cid,
            username=username,
        ) or cid,
    )
    monkeypatch.setattr(
        audit_model,
        "get_account_cid",
        lambda *_: {"auditedCid": "M17 – Gonartrose"},
    )

    response = client.patch(
        "/audits/8355/audited-cid?connection=OPS_Projetos&nr_seq_conta=9777",
        json={"cid": "m17"},
    )

    assert response.status_code == 200
    assert response.json() == {"auditedCid": "M17 – Gonartrose"}
    assert received_parameters == {
        "audit_number": 8355,
        "account_number": 9777,
        "cid": "M17",
        "username": "t3076",
    }
    assert connection.closed is True


def test_update_audited_cid_allows_removing_the_cid(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "update_account_audited_cid", lambda *_: None)
    monkeypatch.setattr(audit_model, "get_account_cid", lambda *_: {"auditedCid": ""})

    response = client.patch(
        "/audits/9885/audited-cid?connection=OPS_Projetos&nr_seq_conta=13470",
        json={"cid": ""},
    )

    assert response.status_code == 200
    assert response.json() == {"auditedCid": ""}
from datetime import datetime
