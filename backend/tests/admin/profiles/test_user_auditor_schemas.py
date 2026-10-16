import pytest
from pydantic import ValidationError

from app.schemas.admin.profiles.user_auditors import (
    UserAuditorBulkDeletePayload,
    UserAuditorBulkRolePayload,
)


def test_role_payload_normalizes_usernames_and_role():
    payload = UserAuditorBulkRolePayload(usernames=[" t1 ", "T2"], role="G")

    assert payload.usernames == ["T1", "T2"]
    assert payload.role == "G"


def test_visualization_role_is_accepted_for_user_assignment():
    payload = UserAuditorBulkRolePayload(usernames=["t1"], role="V")

    assert payload.role == "V"


def test_delete_payload_uses_the_same_username_normalization():
    payload = UserAuditorBulkDeletePayload(usernames=[" t1 "])

    assert payload.usernames == ["T1"]


@pytest.mark.parametrize(
    ("model", "data", "message"),
    [
        (
            UserAuditorBulkRolePayload,
            {"usernames": ["T1", " t1 "], "role": "G"},
            "A lista contém usuários duplicados.",
        ),
        (
            UserAuditorBulkDeletePayload,
            {"usernames": ["T1", " t1 "]},
            "A lista contém usuários duplicados.",
        ),
        (
            UserAuditorBulkRolePayload,
            {"usernames": ["   "], "role": "G"},
            "Informe usuários válidos.",
        ),
    ],
)
def test_payloads_reject_empty_or_duplicate_users(model, data, message):
    with pytest.raises(ValidationError, match=message):
        model.model_validate(data)


def test_role_payload_rejects_unknown_role():
    with pytest.raises(ValidationError):
        UserAuditorBulkRolePayload(usernames=["T1"], role="X")
