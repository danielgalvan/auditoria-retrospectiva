import math

import pytest

from app.services.observability import audit_event_sanitization as sanitization


def test_enum_and_optional_code_validation():
    assert sanitization.normalize_enum(" access ", frozenset({"ACCESS"}), "category") == "ACCESS"
    with pytest.raises(ValueError, match="category"):
        sanitization.normalize_enum("other", frozenset({"ACCESS"}), "category")

    assert sanitization.optional_code(None) is None
    assert sanitization.optional_code("  ") is None
    assert sanitization.optional_code("E-1") == "E-1"
    with pytest.raises(ValueError, match="Código"):
        sanitization.optional_code("bad value")
    with pytest.raises(ValueError, match="Código"):
        sanitization.optional_code("X" * 101)


def test_optional_integer_validation_and_normalization():
    assert sanitization.optional_nonnegative_integer(None, "count") is None
    assert sanitization.optional_nonnegative_integer("2", "count") == 2
    for value in (True, "not a number", "1.5", -1):
        with pytest.raises(ValueError, match="count"):
            sanitization.optional_nonnegative_integer(value, "count")

    assert sanitization.optional_positive_integer(None) is None
    assert sanitization.optional_positive_integer("7") == 7
    assert sanitization.optional_positive_integer("bad") is None
    assert sanitization.optional_positive_integer(0) is None
    with pytest.raises(ValueError, match="sessão"):
        sanitization.optional_positive_integer(True)


def test_endpoint_filtering_and_identifier_replacement():
    assert sanitization.normalize_endpoint(None) is None
    assert sanitization.normalize_endpoint("audits/9885") is None
    assert sanitization.normalize_endpoint("/audits/9885?token=secret#section") == "/audits/{id}"
    assert sanitization.normalize_endpoint("/path with spaces") is None
    assert sanitization.normalize_endpoint("/" + "x" * 200) is None


def test_detail_allowlist_and_field_normalization():
    assert sanitization.sanitize_details(None) is None
    assert sanitization.sanitize_details({}) is None
    assert sanitization.sanitize_details(
        {
            "previous_code": " 12 ",
            "new_code": None,
            "affected_count": "3",
            "changed_fields": ("status", "status", "profileName"),
        }
    ) == '{"previous_code":"12","affected_count":3,"changed_fields":["profileName","status"]}'

    with pytest.raises(ValueError, match="permitidos"):
        sanitization.sanitize_details({"message": "private text"})
    with pytest.raises(ValueError, match="curta"):
        sanitization.sanitize_details({"changed_fields": list(range(33))})
    with pytest.raises(ValueError, match="Extensão"):
        sanitization.sanitize_details({"file_extension": "pdf/../txt"})
    with pytest.raises(ValueError, match="integration_system"):
        sanitization.sanitize_details({"integration_system": "UNKNOWN"})
    with pytest.raises(ValueError, match="excedem"):
        sanitization.sanitize_details({"affected_count": 10**4000})


def test_error_summary_redacts_secrets_and_omits_structured_payloads():
    assert sanitization.sanitize_error_summary(None) is None
    assert sanitization.sanitize_error_summary(" \n  ") is None
    summary = sanitization.sanitize_error_summary(
        "Bearer abc.def authorization:secret cookie=abc password:xyz token=123 "
        "crsftoken=456 https://host/path?key=secret"
    )
    assert "abc.def" not in summary
    assert "secret" not in summary
    assert "xyz" not in summary
    assert "123" not in summary
    assert "456" not in summary
    assert "[REDACTED]" in summary
    assert sanitization.sanitize_error_summary("falha {dados}") == (
        "Falha registrada; detalhes omitidos."
    )
    assert len(sanitization.sanitize_error_summary("x" * 1100)) == 1000


@pytest.mark.parametrize("value", [True, -1, math.inf, math.nan, 1_000_000_000])
def test_duration_rejects_invalid_values(value):
    with pytest.raises(ValueError, match="Duração"):
        sanitization.normalize_duration(value)


def test_duration_rounds_to_milliseconds_and_accepts_none():
    assert sanitization.normalize_duration(None) is None
    assert sanitization.normalize_duration(1.23456) == 1.235
