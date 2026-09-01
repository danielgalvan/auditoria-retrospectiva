import pytest
from fastapi.testclient import TestClient

from app.auth import require_authenticated_connection
from app.main import app
from app.models import audit as audit_model


class FakeConnection:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


@pytest.fixture
def client():
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3076",
        "audit_search_transaction_id": 2406,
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
    assert ":nr_seq_analise" in logged_events[0][3]["queryTemplate"]
    assert "9145" in logged_events[0][3]["queryWithParameters"]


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


def test_get_interchange_report_data_returns_the_procedures_for_the_audit(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "get_interchange_report_data",
        lambda _, audit_number: [{"auditNumber": str(audit_number), "procedureCode": "10101012"}],
    )

    response = client.get("/audits/8355/interchange-report-data?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [{"auditNumber": "8355", "procedureCode": "10101012"}]
    assert connection.closed is True


def test_get_interchange_report_detail_returns_the_selected_sequence(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "get_interchange_report_detail",
        lambda _, audit_number, sequence: {"auditNumber": str(audit_number), "sequence": str(sequence)},
    )

    response = client.get("/audits/8355/interchange-report-data/15?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == {"auditNumber": "8355", "sequence": "15"}
    assert connection.closed is True


def test_create_interchange_report_data_uses_the_selected_audit_and_logged_user(client, monkeypatch):
    connection = FakeConnection()
    received_parameters = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "create_interchange_report_data",
        lambda _, audit_number, origin, code, procedure_date, username: received_parameters.update(
            audit_number=audit_number,
            origin=origin,
            code=code,
            procedure_date=str(procedure_date),
            username=username,
        ) or 42,
    )
    monkeypatch.setattr(audit_model, "get_interchange_report_detail", lambda *_: {"sequence": "42"})

    response = client.post(
        "/audits/8355/interchange-report-data?connection=OPS_Projetos",
        json={"procedureOrigin": "5", "procedureCode": "30701015", "procedureDate": "2026-09-01"},
    )

    assert response.status_code == 200
    assert response.json() == {"sequence": "42"}
    assert received_parameters == {
        "audit_number": 8355,
        "origin": "5",
        "code": "30701015",
        "procedure_date": "2026-09-01",
        "username": "t3076",
    }
    assert connection.closed is True


def test_get_interchange_procedure_origins_returns_allowed_options(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "get_interchange_procedure_origins", lambda _: [{"value": "5", "label": "CBHPM"}])

    response = client.get("/audits/interchange-procedure-origins?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [{"value": "5", "label": "CBHPM"}]
    assert connection.closed is True


def test_search_interchange_procedures_uses_origin_and_term(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "search_interchange_procedures",
        lambda _, origin, term: [{"code": "30701015", "description": f"{origin}-{term}"}],
    )

    response = client.get("/audits/interchange-procedures?connection=OPS_Projetos&ie_origem_proced=5&term=abdominal")

    assert response.status_code == 200
    assert response.json() == [{"code": "30701015", "description": "5-abdominal"}]
    assert connection.closed is True


def test_delete_interchange_report_data_deletes_only_the_selected_sequence(client, monkeypatch):
    connection = FakeConnection()
    received_parameters = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "delete_interchange_report_data",
        lambda _, audit_number, sequence: received_parameters.update(
            audit_number=audit_number,
            sequence=sequence,
        ) or True,
    )

    response = client.delete("/audits/8355/interchange-report-data/15?connection=OPS_Projetos")

    assert response.status_code == 204
    assert received_parameters == {"audit_number": 8355, "sequence": 15}
    assert connection.closed is True


def test_update_interchange_report_data_updates_selected_sequence_with_logged_user(client, monkeypatch):
    connection = FakeConnection()
    received_parameters = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "update_interchange_report_data",
        lambda _, audit_number, sequence, origin, code, procedure_date, username: received_parameters.update(
            audit_number=audit_number,
            sequence=sequence,
            origin=origin,
            code=code,
            procedure_date=str(procedure_date),
            username=username,
        ) or True,
    )
    monkeypatch.setattr(
        audit_model,
        "get_interchange_report_detail",
        lambda *_: {"sequence": "15", "procedureCode": "3071015"},
    )

    response = client.put(
        "/audits/8355/interchange-report-data/15?connection=OPS_Projetos",
        json={"procedureOrigin": "5", "procedureCode": "3071015", "procedureDate": "2026-09-01"},
    )

    assert response.status_code == 200
    assert response.json() == {"sequence": "15", "procedureCode": "3071015"}
    assert received_parameters == {
        "audit_number": 8355,
        "sequence": 15,
        "origin": "5",
        "code": "3071015",
        "procedure_date": "2026-09-01",
        "username": "t3076",
    }
    assert connection.closed is True


def test_get_interchange_authorized_procedures_returns_data_for_the_audit(client, monkeypatch):
    connection = FakeConnection()
    expected = {
        "columns": [{"key": "nr_sequencia", "label": "Nr Sequencia"}],
        "items": [{"nr_sequencia": "7"}],
    }
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "get_interchange_authorized_procedures_data",
        lambda _, audit_number: expected if audit_number == 8355 else None,
    )

    response = client.get("/audits/8355/interchange-authorized-procedures-data?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == expected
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
from datetime import datetime
