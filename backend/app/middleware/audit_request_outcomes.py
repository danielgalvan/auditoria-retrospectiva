"""Registro dos resultados de operações HTTP nos logs de auditoria."""

from fastapi import Request
from starlette.concurrency import run_in_threadpool

from app.security.session import SESSION_COOKIE, get_session_data
from app.services.observability.audit_event_logging import (
    audit_operation,
    record_audit_event,
)


async def record_audit_request_outcomes(request: Request, call_next):
    """Correlaciona eventos por request e registra recusas/falhas HTTP relevantes."""
    with audit_operation():
        session = get_session_data(request.cookies.get(SESSION_COOKIE))

        async def record_failure(category, action, status_code, stage, summary):
            if not session:
                return
            route = request.scope.get("route")
            await run_in_threadpool(
                record_audit_event,
                session.get("connection", ""),
                session,
                category=category,
                action=action,
                outcome="DENIED" if status_code == 403 else "FAILED",
                source="BACKEND",
                resource_type="ENDPOINT",
                http_method=request.method,
                endpoint=getattr(route, "path", request.url.path),
                http_status=status_code,
                error_code=f"HTTP_{status_code}",
                error_stage=stage,
                error_summary=summary,
            )

        try:
            response = await call_next(request)
        except Exception:
            await record_failure(
                "ERROR",
                "operation_failed",
                500,
                "api",
                "Falha ao processar a solicitação.",
            )
            raise

        if session and (response.status_code == 403 or response.status_code >= 500):
            is_denied = response.status_code == 403
            is_integration_failure = response.status_code == 502
            await record_failure(
                "ACCESS"
                if is_denied
                else "INTEGRATION"
                if is_integration_failure
                else "ERROR",
                "access_denied"
                if is_denied
                else "integration_failed"
                if is_integration_failure
                else "operation_failed",
                response.status_code,
                "authorization"
                if is_denied
                else "integration"
                if is_integration_failure
                else "api",
                "Acesso negado para esta operação."
                if is_denied
                else "Falha durante uma integração."
                if is_integration_failure
                else "Falha ao processar a solicitação.",
            )
        return response
