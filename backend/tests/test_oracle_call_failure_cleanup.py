import pytest

from app.services.account_cid_data import get_account_cid, search_cids
from app.services.account_honoraria_data import get_account_honoraria
from app.services.audit_message_auditor_types import get_audit_message_auditor_types
from app.services.audit_message_auditors import search_audit_message_auditors
from app.services.audit_message_council_ufs import get_audit_message_council_ufs
from app.services.audit_authorizations_data import (
    get_account_guide_number,
    get_audit_authorizations,
)
from app.services.audit_protocol_data import get_audit_protocol
from app.services.audit_discount_reasons_data import get_audit_discount_reasons
from app.services.audit_editability import get_audit_editability
from app.services.beneficiary_search_data import search_beneficiaries
from app.services.billing_items_data import activate_billing_items
from app.services.interchange_procedure_origins import (
    get_interchange_procedure_origins,
)
from app.services.interchange_procedures import search_interchange_procedures
from app.services.interchange_report_account_data import (
    get_interchange_report_account_data,
)
from app.services.previous_analysis_guides import get_previous_analysis_guides
from app.services.provider_search_data import search_providers


class FakeOutputVariable:
    def getvalue(self):
        return None


class FailingCursor:
    def __init__(self, failure):
        self.failure = failure
        self.closed = False

    def var(self, *_args, **_kwargs):
        return FakeOutputVariable()

    def callproc(self, *_args, **_kwargs):
        raise self.failure

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor

    def cursor(self):
        return self.cursor_instance


@pytest.mark.parametrize(
    ("operation", "arguments"),
    [
        (get_account_cid, (1726, 2548, 13470)),
        (search_cids, ("M17",)),
        (get_account_honoraria, (1726, 2548, 13470)),
        (get_audit_authorizations, (330,)),
        (get_account_guide_number, (1720, 7260)),
        (get_audit_editability, (1720,)),
        (get_audit_message_auditor_types, ()),
        (search_audit_message_auditors, ("maria",)),
        (get_audit_message_council_ufs, ()),
        (get_audit_protocol, (1527,)),
        (search_beneficiaries, ("Maria",)),
        (get_previous_analysis_guides, (1726, 105)),
        (search_providers, ("Hospital", 1)),
        (get_audit_discount_reasons, (1,)),
        (get_interchange_procedure_origins, ()),
        (search_interchange_procedures, ("T", "consulta")),
        (activate_billing_items, (1726, "t3590")),
        (get_interchange_report_account_data, (1726, 13470, 2548)),
    ],
)
def test_oracle_call_failure_is_preserved_and_closes_cursor(operation, arguments):
    failure = RuntimeError("erro original do Oracle")
    cursor = FailingCursor(failure)

    with pytest.raises(RuntimeError, match="erro original do Oracle") as error:
        operation(FakeConnection(cursor), *arguments)

    assert error.value is failure
    assert cursor.closed is True
