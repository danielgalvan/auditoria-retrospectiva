import pytest

from app.services.auth.session.application_environment import get_audit_environment


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        ("development", "DEVELOPMENT"),
        (" QA-1 ", "QA-1"),
        ("prod_east", "PROD_EAST"),
        ("", "DEVELOPMENT"),
        ("bad value", "DEVELOPMENT"),
        ("x" * 41, "DEVELOPMENT"),
    ],
)
def test_get_audit_environment_normalizes_or_uses_safe_fallback(monkeypatch, value, expected):
    monkeypatch.setenv("APP_ENV", value)
    assert get_audit_environment() == expected


def test_get_audit_environment_defaults_when_unset(monkeypatch):
    monkeypatch.delenv("APP_ENV", raising=False)
    assert get_audit_environment() == "DEVELOPMENT"
