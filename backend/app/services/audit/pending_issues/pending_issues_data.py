"""Adaptadores Oracle para cadastro, consulta e histórico de pendências."""

from typing import Any

import oracledb

from app.services.common.oracle_values import scalar_out


class PendingIssueDataError(ValueError):
    def __init__(self, message: str, status_code: int):
        self.status_code = status_code
        super().__init__(message)


_ORACLE_ERROR_MAP = {
    20010: (422, "Informe um título, texto e identificação de item válidos."),
    20012: (404, "Pendência não encontrada nesta auditoria."),
    20013: (409, "Reabra a pendência antes de editá-la ou excluí-la."),
}


def _database_error(error: Exception) -> PendingIssueDataError | None:
    for detail in getattr(error, "args", ()):
        code = getattr(detail, "code", None)
        if code is None:
            continue
        mapped = _ORACLE_ERROR_MAP.get(abs(int(code)))
        if mapped:
            return PendingIssueDataError(mapped[1], mapped[0])
    return None


def _mutate(connection: Any, procedure: str, parameters: list[Any], output_type=None):
    cursor = connection.cursor()
    output = cursor.var(output_type) if output_type else None
    if output is not None:
        parameters.append(output)
    try:
        cursor.callproc(f"INTERFACE_AUDITORIA_PENDENCIAS_PCK.{procedure}", parameters)
        connection.commit()
        return scalar_out(output.getvalue()) if output is not None else None
    except Exception as error:
        connection.rollback()
        mapped_error = _database_error(error)
        if mapped_error:
            raise mapped_error from error
        raise
    finally:
        cursor.close()


def _format_date(value):
    return value.isoformat() if value else None


def get_pending_issues(connection: Any, audit_number: int) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_PENDENCIAS_PCK.OBTER", [audit_number, output]
        )
        result_cursor = output.getvalue()
        columns = [column[0].lower() for column in result_cursor.description]
        rows = [dict(zip(columns, row)) for row in result_cursor.fetchall()]
        return [
            {
                "id": str(row["nr_seq_pendencia"]),
                "auditNumber": int(row["nr_seq_analise"]),
                "accountNumber": str(row["nr_seq_conta"]),
                "procedureAccountId": str(row.get("nr_seq_conta_proc") or ""),
                "materialAccountId": str(row.get("nr_seq_conta_mat") or ""),
                "procedureParticipantId": str(row.get("nr_seq_proc_partic") or ""),
                "title": row.get("ds_titulo") or "",
                "text": row.get("ds_texto") or "",
                "resolved": str(row.get("ie_resolvida") or "N").upper() == "S",
                "createdBy": row.get("nm_usuario_criacao") or "",
                "createdAt": _format_date(row.get("dt_criacao")),
                "updatedBy": row.get("nm_usuario_atualizacao") or "",
                "updatedAt": _format_date(row.get("dt_atualizacao")),
                "resolvedBy": row.get("nm_usuario_resolucao") or "",
                "resolvedAt": _format_date(row.get("dt_resolucao")),
            }
            for row in rows
        ]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def count_pending_issues(connection: Any, audit_number: int) -> int:
    cursor = connection.cursor()
    output = cursor.var(int)
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_PENDENCIAS_PCK.CONTAR_PENDENTES",
            [audit_number, output],
        )
        return int(scalar_out(output.getvalue()) or 0)
    finally:
        cursor.close()


def create_pending_issue(
    connection: Any,
    audit_number: int,
    account_number: int,
    procedure_id: int | None,
    material_id: int | None,
    participant_id: int | None,
    title: str,
    text: str,
    username: str,
) -> int:
    return int(
        _mutate(
            connection,
            "CRIAR",
            [
                audit_number,
                account_number,
                procedure_id,
                material_id,
                participant_id,
                title,
                text,
                username,
            ],
            int,
        )
    )


def update_pending_issue(
    connection: Any, audit_number: int, issue_id: int, title: str, text: str, username: str
) -> None:
    _mutate(
        connection,
        "ALTERAR",
        [audit_number, issue_id, title, text, username],
    )


def set_pending_issue_resolved(
    connection: Any, audit_number: int, issue_id: int, resolved: bool, username: str
) -> None:
    _mutate(
        connection,
        "DEFINIR_RESOLVIDA",
        [audit_number, issue_id, "S" if resolved else "N", username],
    )


def delete_pending_issue(
    connection: Any, audit_number: int, issue_id: int, username: str
) -> None:
    _mutate(connection, "EXCLUIR", [audit_number, issue_id, username])
