"""Configuração da suíte de testes Oracle."""

import os

import pytest

from app.database.connection import DATABASES
from fastapi.testclient import TestClient

from app.main import app
from app.security.session import require_authenticated_connection

ORACLE_INTEGRATION_TEST_FILES = {
    "test_oracle_audit_messages_integration.py",
    "test_oracle_internal_audit_message_groups_integration.py",
    "test_oracle_audit_observations_integration.py",
    "test_oracle_audit_search_integration.py",
    "test_audit_table_preferences_oracle_integration.py",
    "test_oracle_billing_items_integration.py",
    "test_catalog_filter_preferences_oracle_integration.py",
    "test_oracle_cid_integration.py",
    "test_oracle_group_configuration_integration.py",
    "test_oracle_interchange_report_integration.py",
    "test_oracle_profile_configuration_integration.py",
    "test_oracle_discount_reasons_integration.py",
    "test_oracle_audit_attachments_integration.py",
    "test_oracle_audit_event_logging_integration.py",
    "test_oracle_interchange_doctors_integration.py",
    "test_oracle_query_packages_integration.py",
    "test_oracle_interface_configuration_integration.py",
    "test_oracle_user_auditors_integration.py",
    "test_oracle_tiss_glosa_reasons_integration.py",
    "test_oracle_audit_message_catalogs_integration.py",
    "test_oracle_billing_item_batch_progress_integration.py",
    "test_oracle_second_consultation_packages_integration.py",
}


def pytest_addoption(parser):
    group = parser.getgroup("oracle")
    group.addoption(
        "--oracle-connection",
        choices=sorted(DATABASES),
        help="Conexão Oracle configurada em app.database.connection.DATABASES.",
    )
    group.addoption(
        "--skip-oracle-integration",
        action="store_true",
        help="Pula os testes que acessam o Oracle real.",
    )


def pytest_configure(config):
    if config.getoption("--skip-oracle-integration"):
        config._skip_oracle_integration = True
        return

    selected = config.getoption("--oracle-connection") or os.getenv(
        "ORACLE_TEST_CONNECTION"
    )
    if selected is not None and selected not in DATABASES:
        raise pytest.UsageError(
            f"Conexão Oracle inválida: {selected}. Opções: {', '.join(sorted(DATABASES))}."
        )

    if selected is None:
        options = sorted(DATABASES)
        capture_manager = config.pluginmanager.getplugin("capturemanager")
        if capture_manager is not None:
            capture_manager.suspend_global_capture(in_=True)
        try:
            print("\nSelecione a conexão Oracle para os testes de integração:")
            for index, name in enumerate(options, start=1):
                print(f"  {index}) {name}")

            while True:
                try:
                    answer = input("Número da conexão: ").strip()
                except (EOFError, OSError) as error:
                    raise pytest.UsageError(
                        "Não foi possível ler a escolha da conexão. Use "
                        "--oracle-connection <nome> ou defina ORACLE_TEST_CONNECTION. "
                        "Para executar somente os testes unitários, use "
                        "--skip-oracle-integration."
                    ) from error
                if answer.isdigit() and 1 <= int(answer) <= len(options):
                    selected = options[int(answer) - 1]
                    break
                print("Opção inválida; informe o número de uma conexão da lista.")
        finally:
            if capture_manager is not None:
                capture_manager.resume_global_capture()

    os.environ["ORACLE_TEST_CONNECTION"] = selected
    config._skip_oracle_integration = False


def pytest_collection_modifyitems(config, items):
    if not getattr(config, "_skip_oracle_integration", False):
        return

    marker = pytest.mark.skip(reason="--skip-oracle-integration informado")
    for item in items:
        if item.path.name in ORACLE_INTEGRATION_TEST_FILES:
            item.add_marker(marker)


@pytest.fixture(autouse=True)
def isolate_audit_batch_lock_for_unit_tests(request, monkeypatch):
    """Evita acesso ao Oracle nos testes unitários de autorização e bloqueio."""
    if (
        request.node.path.name in ORACLE_INTEGRATION_TEST_FILES
        or request.node.path.name == "test_audit_group_access_service.py"
    ):
        return

    from app.security import auditor_roles
    from app.services.audit.items import audit_group_access

    class FakeConnection:
        def __init__(self):
            self.closed = False

        def close(self):
            self.closed = True

    connection = FakeConnection()
    monkeypatch.setattr(audit_group_access, "_oracle_access", lambda *_args: True)
    monkeypatch.setattr(auditor_roles, "get_connection", lambda _name: connection)
    monkeypatch.setattr(
        auditor_roles, "is_billing_item_batch_running", lambda *_args: False
    )


@pytest.fixture
def client():
    """Cliente autenticado padrão para testes de endpoints da interface."""
    missing = object()
    previous_override = app.dependency_overrides.get(
        require_authenticated_connection, missing
    )
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
    }
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        if previous_override is missing:
            app.dependency_overrides.pop(require_authenticated_connection, None)
        else:
            app.dependency_overrides[require_authenticated_connection] = previous_override
