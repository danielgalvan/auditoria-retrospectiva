"""Orquestra decisões em lote sobre itens faturados."""

from logging import getLogger
from time import perf_counter
from typing import Any, Callable

from app.schemas.audit.billing_item_glosa import (
    BillingItemBatchEntry,
    BillingItemBatchPayload,
)
from app.services.audit.items.billing_item_batch_actions import (
    execute_billing_item_entry,
    get_billing_item_batch_blocked_items,
    get_billing_item_batch_phases,
)
from app.services.audit.items.billing_item_error_messages import (
    public_billing_item_failure,
)


_LOGGER = getLogger(__name__)


def _is_participant(item: BillingItemBatchEntry) -> bool:
    return item.procedure_participant_id is not None


def _procedure_id(item: BillingItemBatchEntry) -> int | None:
    return item.procedure_account_id


def execute_billing_item_batch(
    connection: Any,
    *,
    audit_number: int,
    transaction_id: int,
    payload: BillingItemBatchPayload,
    establishment: int,
    responsible_group: int | None,
    username: str,
    connection_factory: Callable[[], Any] | None = None,
    progress_callback: Callable[[dict[str, Any]], None] | None = None,
) -> dict[str, Any]:
    """Executa decisões em sequência, preservando dependências pai/participante."""
    started_at = perf_counter()
    current_transaction_id = transaction_id
    succeeded: list[dict[str, Any]] = []
    failures: list[dict[str, Any]] = []
    failure_samples: list[dict[str, str]] = []
    failed_participant_procedures: set[int] = set()
    failed_parent_procedures: set[int] = set()
    ordered_phases = get_billing_item_batch_phases(
        connection, payload.operation, payload.items
    )
    items_by_client_id = {item.client_id: item for item in payload.items}
    total = len(payload.items)
    processed = 0
    last_logged_progress = 0

    item_connection = connection

    def get_item_connection() -> Any:
        nonlocal item_connection
        if connection_factory is not None and item_connection is connection:
            item_connection = connection_factory()
        return item_connection

    def execute(item: BillingItemBatchEntry, item_transaction_id: int) -> dict[str, Any]:
        item_started_at = perf_counter()
        item_connection = None
        try:
            item_connection = get_item_connection()
            result = execute_billing_item_entry(
                item_connection,
                audit_number=audit_number,
                transaction_id=item_transaction_id,
                payload=payload,
                item=item,
                establishment=establishment,
                responsible_group=responsible_group,
                username=username,
            )
            return {
                "client_id": item.client_id,
                "transaction_id": result["transaction_id"],
                "elapsed_ms": round((perf_counter() - item_started_at) * 1000),
                "failure": None,
            }
        except ValueError as error:
            return {
                "client_id": item.client_id,
                "transaction_id": item_transaction_id,
                "elapsed_ms": round((perf_counter() - item_started_at) * 1000),
                "failure": public_billing_item_failure(error),
            }
        except Exception as error:
            if item_connection is not None:
                try:
                    item_connection.rollback()
                except Exception:
                    pass
            _LOGGER.exception(
                "Falha técnica ao decidir item do lote: análise=%s, item=%s",
                audit_number,
                item.client_id,
            )
            return {
                "client_id": item.client_id,
                "transaction_id": item_transaction_id,
                "elapsed_ms": round((perf_counter() - item_started_at) * 1000),
                "failure": public_billing_item_failure(error),
            }

    def mark_result(item: BillingItemBatchEntry, result: dict[str, Any]) -> None:
        nonlocal processed, current_transaction_id, last_logged_progress
        processed += 1
        if result["failure"] is None:
            succeeded.append(
                {"client_id": result["client_id"], "elapsed_ms": result["elapsed_ms"]}
            )
            if _is_participant(item):
                current_transaction_id = result["transaction_id"]
        else:
            failures.append(
                {
                    "client_id": result["client_id"],
                    "message": result["failure"],
                    "elapsed_ms": result["elapsed_ms"],
                }
            )
            if len(failure_samples) < 3:
                failure_samples.append(
                    {
                        "client_id": str(result["client_id"]),
                        "message": result["failure"],
                    }
                )
            _LOGGER.warning(
                "Falha em item do lote: análise=%s, item=%s, erro=%s",
                audit_number,
                result["client_id"],
                result["failure"],
            )
            procedure_id = _procedure_id(item)
            if _is_participant(item) and procedure_id is not None:
                failed_participant_procedures.add(procedure_id)
            if not _is_participant(item) and procedure_id is not None:
                failed_parent_procedures.add(procedure_id)

        progress_interval = max(1, total // 50)
        if processed == total or processed - last_logged_progress >= progress_interval:
            last_logged_progress = processed
            _LOGGER.info(
                "Lote de decisões da análise %s: operação=%s, processados=%s/%s, "
                "sucesso=%s, falhas=%s",
                audit_number,
                payload.operation,
                processed,
                total,
                len(succeeded),
                len(failures),
            )
        if progress_callback is not None:
            try:
                progress_callback(
                    {
                        "processed": processed,
                        "total": total,
                        "succeeded": len(succeeded),
                        "failures": len(failures),
                        "failure_samples": list(failure_samples),
                        "elapsed_ms": round((perf_counter() - started_at) * 1000),
                    }
                )
            except Exception:
                _LOGGER.warning("Falha ao atualizar progresso do lote de itens.")

    try:
        _LOGGER.info(
            "Iniciando lote de decisões da análise %s: operação=%s, itens=%s, "
            "concorrência=%s",
            audit_number,
            payload.operation,
            total,
            1,
        )

        for phase_number in sorted(ordered_phases):
            phase = [
                items_by_client_id[client_id]
                for client_id in ordered_phases[phase_number]
                if client_id in items_by_client_id
            ]
            blocked_items = get_billing_item_batch_blocked_items(
                connection,
                payload.operation,
                phase,
                failed_participant_procedures,
                failed_parent_procedures,
            )
            eligible: list[BillingItemBatchEntry] = []
            for item in phase:
                block_reason = blocked_items.get(item.client_id)
                if block_reason:
                    mark_result(
                        item,
                        {
                            "client_id": item.client_id,
                            "elapsed_ms": 0,
                            "transaction_id": current_transaction_id,
                            "failure": block_reason,
                        },
                    )
                else:
                    eligible.append(item)

            if not eligible:
                continue

            # A execução serial evita concorrência entre itens da mesma análise;
            # análises diferentes continuam concorrentes no executor global.
            for item in eligible:
                result = execute(item, current_transaction_id)
                mark_result(item, result)

        input_order = {item.client_id: index for index, item in enumerate(payload.items)}
        succeeded.sort(key=lambda item: input_order.get(item["client_id"], total))
        failures.sort(key=lambda item: input_order.get(item["client_id"], total))
        elapsed_ms = round((perf_counter() - started_at) * 1000)
        _LOGGER.info(
            "Lote de decisões da análise %s concluído: operação=%s, processados=%s/%s, "
            "sucesso=%s, falhas=%s, duração_ms=%s",
            audit_number,
            payload.operation,
            processed,
            total,
            len(succeeded),
            len(failures),
            elapsed_ms,
        )
        return {
            "success": not failures,
            "operation": payload.operation,
            "transaction_id": current_transaction_id,
            "elapsed_ms": elapsed_ms,
            "succeeded": succeeded,
            "failures": failures,
        }
    finally:
        if connection_factory is not None and item_connection is not connection:
            try:
                item_connection.close()
            except Exception:
                _LOGGER.warning("Falha ao devolver conexão Oracle do lote de itens.")
