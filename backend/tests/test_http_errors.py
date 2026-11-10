from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.errors.http import (
    _SAFE_GENERIC_DETAIL,
    internal_http_error,
    sanitize_http_error_detail,
)


def test_http_error_sanitizer_hides_oracle_and_sql_details_recursively():
    detail = {
        "message": "Falha ao executar ORA-06512: TASY.PLS_GUIA_PLANO_UPDATE",
        "items": ["SELECT * FROM PLS_CONTA", "Motivo inválido."],
    }

    assert sanitize_http_error_detail(detail) == {
        "message": _SAFE_GENERIC_DETAIL,
        "items": [_SAFE_GENERIC_DETAIL, "Motivo inválido."],
    }


def test_http_error_sanitizer_preserves_domain_messages():
    assert sanitize_http_error_detail("Motivo de glosa inválido.") == (
        "Motivo de glosa inválido."
    )
    assert sanitize_http_error_detail("ORA-20852: A etapa médica foi alterada.") == (
        "A etapa médica foi alterada."
    )


def test_internal_http_error_keeps_public_detail_separate_from_exception():
    error = RuntimeError("ORA-06512: TASY.PLS_GUIA_PLANO_UPDATE at line 23")

    response = internal_http_error(
        error,
        detail="Não foi possível finalizar a análise.",
        context="Falha na finalização.",
    )

    assert response.status_code == 502
    assert response.detail == "Não foi possível finalizar a análise."


def test_registered_http_handler_redacts_oracle_details_from_api_response():
    from app.main import handle_http_exception

    test_app = FastAPI()
    test_app.add_exception_handler(StarletteHTTPException, handle_http_exception)

    @test_app.get("/failure")
    def raise_oracle_failure():
        raise HTTPException(
            status_code=500,
            detail="ORA-06512: TASY.PLS_GUIA_PLANO_UPDATE at line 23",
        )

    with TestClient(test_app) as client:
        response = client.get("/failure")

    assert response.status_code == 500
    assert response.json() == {"detail": _SAFE_GENERIC_DETAIL}
