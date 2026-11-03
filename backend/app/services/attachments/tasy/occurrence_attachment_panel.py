"""Operações do painel nativo de anexos de ocorrência do Tasy."""

import json
import mimetypes
import re
from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException

from app.services.attachments.tasy.tasy_attachment_config import (
    MAX_RESPONSE_BYTES,
    OCCURRENCE_ATTACHMENT_DATASOURCE_PATH,
    OCCURRENCE_ATTACHMENT_DELETE_PATH,
    OCCURRENCE_ATTACHMENT_FUNCTION_CODE,
    OCCURRENCE_ATTACHMENT_NEW_RECORD_PATH,
    OCCURRENCE_ATTACHMENT_PANEL_CODE,
    OCCURRENCE_ATTACHMENT_PERSIST_PATH,
)
from app.services.attachments.tasy.tasy_attachment_storage import (
    _upload_tasy_attachment,
)
from app.services.attachments.tasy.tasy_attachment_support import (
    _normalize_tasy_persist_value,
    _validate_storage_path,
)
from app.services.attachments.tasy.tasy_attachment_transport import (
    _decode_tasy_json,
    _get_schematic_headers,
    _post_tasy_json,
)

OCCURRENCE_ATTACHMENT_TABLE = "PLS_OCORRENCIA_ANEXO"


def add_tasy_occurrence_attachment(
    connection: str,
    session: dict[str, Any],
    occurrence_sequence: int,
    file_name: str,
    display_name: str,
    content_type: str,
    content: bytes,
    attached_at: str | None = None,
) -> int:
    """Envia o arquivo e cria o vínculo no painel de ocorrência do Tasy."""
    base_url, headers = _get_schematic_headers(connection, session)
    headers["feature-code"] = str(OCCURRENCE_ATTACHMENT_FUNCTION_CODE)
    parameters = _occurrence_parameters(occurrence_sequence)
    new_record_payload = {
        "acao": "NEW_RECORD",
        "functionVariables": {},
        "lookupActivatorParameters": {},
        "paramsByName": parameters,
        "tableName": OCCURRENCE_ATTACHMENT_TABLE,
    }
    response = _post_tasy_json(
        f"{base_url}{OCCURRENCE_ATTACHMENT_NEW_RECORD_PATH}",
        headers,
        new_record_payload,
        action="preparar o novo anexo da ocorrência",
    )
    new_record_data = _decode_tasy_json(
        response, "O Tasy retornou dados inválidos para o novo anexo."
    )
    data = new_record_data.get("dados") if isinstance(new_record_data, dict) else None
    if not isinstance(data, dict):
        raise HTTPException(
            status_code=502,
            detail="O Tasy não retornou os dados para criar o anexo da ocorrência.",
        )
    record = data.get("registro")
    response_parameters = data.get("paramsByName")
    if not isinstance(record, dict) or not isinstance(response_parameters, dict):
        raise HTTPException(
            status_code=502,
            detail="O Tasy não retornou os campos necessários para criar o anexo.",
        )

    sequence = _number(record.get("NR_SEQUENCIA"))
    parent_sequence = _number(record.get("NR_SEQ_OCORRENCIA"))
    if sequence is None or parent_sequence != occurrence_sequence:
        raise HTTPException(
            status_code=502,
            detail="O Tasy preparou o anexo para outra ocorrência.",
        )

    storage_path = _upload_occurrence_file(
        base_url, headers, file_name, content_type, content
    )
    normalized_record = _normalize_tasy_persist_value(record)
    normalized_record["NM_ANEXO"] = display_name
    normalized_record["DS_ANEXO"] = storage_path
    if attached_at:
        normalized_record["DT_ANEXO"] = _tasy_instant(attached_at)

    params_by_name = dict(response_parameters)
    params_by_name.update(parameters)
    record_old = _normalize_tasy_persist_value(record)
    record_old["_NEW_RECORD"] = True
    persist_payload = {
        "acao": "INSERT",
        "attachedFile": {
            "DS_ANEXO": {
                "attribute": "DS_ANEXO",
                "file": storage_path,
                "saveOnBase": False,
                "stored": storage_path,
            }
        },
        "functionVariables": {},
        "lookupActivatorParameters": {},
        "paramsByName": params_by_name,
        "registro": normalized_record,
        "registroOld": record_old,
        "tableName": OCCURRENCE_ATTACHMENT_TABLE,
    }
    persist_response = _post_tasy_json(
        f"{base_url}{OCCURRENCE_ATTACHMENT_PERSIST_PATH}",
        headers,
        persist_payload,
        action="salvar o anexo da ocorrência",
    )
    _decode_tasy_json(
        persist_response, "O Tasy retornou uma resposta inválida ao salvar o anexo."
    )
    return sequence


def update_tasy_occurrence_attachment(
    connection: str,
    session: dict[str, Any],
    occurrence_sequence: int,
    attachment_sequence: int,
    storage_path: str | None,
    display_name: str,
    attached_at: str | None = None,
    file_name: str | None = None,
    content_type: str | None = None,
    content: bytes | None = None,
) -> None:
    """Atualiza nome/data e, opcionalmente, substitui o arquivo do anexo."""
    record, base_url, headers, parameters = _get_occurrence_record(
        connection, session, occurrence_sequence, attachment_sequence
    )
    current_path = _record_value(record, "DS_ANEXO") or None
    if current_path != (storage_path or None):
        raise HTTPException(status_code=404, detail="Anexo não encontrado no Tasy.")
    if current_path:
        _validate_storage_path(str(current_path))

    updated_record = _normalize_tasy_persist_value(record)
    record_old = _normalize_tasy_persist_value(record)
    updated_record["NM_ANEXO"] = display_name
    if attached_at:
        updated_record["DT_ANEXO"] = _tasy_instant(attached_at)

    attached_file = None
    if file_name is not None:
        if content is None or not content:
            raise HTTPException(
                status_code=422, detail="O arquivo selecionado está vazio."
            )
        new_path = _upload_occurrence_file(
            base_url,
            headers,
            file_name,
            content_type or "application/octet-stream",
            content,
        )
        updated_record["DS_ANEXO"] = new_path
        attached_file = {
            "DS_ANEXO": {
                "attribute": "DS_ANEXO",
                "file": new_path,
                "saveOnBase": False,
                "stored": new_path,
            }
        }

    persist_payload = {
        "acao": "UPDATE",
        "functionVariables": {},
        "lookupActivatorParameters": {},
        "paramsByName": parameters,
        "registro": updated_record,
        "registroOld": record_old,
        "tableName": OCCURRENCE_ATTACHMENT_TABLE,
    }
    if attached_file:
        persist_payload["attachedFile"] = attached_file
    response = _post_tasy_json(
        f"{base_url}{OCCURRENCE_ATTACHMENT_PERSIST_PATH}",
        headers,
        persist_payload,
        action="atualizar o anexo da ocorrência",
    )
    _decode_tasy_json(
        response, "O Tasy retornou uma resposta inválida ao atualizar o anexo."
    )


def delete_tasy_occurrence_attachment(
    connection: str,
    session: dict[str, Any],
    occurrence_sequence: int,
    attachment_sequence: int,
    storage_path: str | None,
) -> None:
    """Exclui o registro pelo painel nativo de anexos do Tasy."""
    record, base_url, headers, parameters = _get_occurrence_record(
        connection, session, occurrence_sequence, attachment_sequence
    )
    current_path = _record_value(record, "DS_ANEXO") or None
    if current_path != (storage_path or None):
        raise HTTPException(status_code=404, detail="Anexo não encontrado no Tasy.")
    if current_path:
        _validate_storage_path(str(current_path))

    normalized_record = _normalize_tasy_persist_value(record)
    delete_payload = {
        "acao": "DELETE",
        "functionVariables": {},
        "lookupActivatorParameters": {},
        "paramsByName": parameters,
        "records": [normalized_record],
        "registro": {
            key: value for key, value in normalized_record.items() if key != "_hashCode"
        },
        "registroOld": None,
        "tableName": OCCURRENCE_ATTACHMENT_TABLE,
    }
    response = _post_tasy_json(
        f"{base_url}{OCCURRENCE_ATTACHMENT_DELETE_PATH}",
        headers,
        delete_payload,
        action="excluir o anexo da ocorrência",
    )
    _decode_tasy_json(
        response, "O Tasy retornou uma resposta inválida ao excluir o anexo."
    )


def _get_occurrence_record(
    connection: str,
    session: dict[str, Any],
    occurrence_sequence: int,
    attachment_sequence: int,
) -> tuple[dict[str, Any], str, dict[str, str], dict[str, Any]]:
    base_url, headers = _get_schematic_headers(connection, session)
    headers["feature-code"] = str(OCCURRENCE_ATTACHMENT_FUNCTION_CODE)
    parameters = _occurrence_parameters(occurrence_sequence)
    datasource_payload = {
        "actionName": None,
        "filterValues": {},
        "functionVariables": {},
        "legendDefinition": None,
        "pageBegin": 1,
        "parameters": parameters,
        "recordsPerPage": 500,
        "saveOrderBy": False,
        "tipoAtivacao": 3,
    }
    response = _post_tasy_json(
        f"{base_url}{OCCURRENCE_ATTACHMENT_DATASOURCE_PATH}",
        headers,
        datasource_payload,
        action="localizar o anexo da ocorrência",
    )
    if len(response) > MAX_RESPONSE_BYTES:
        raise HTTPException(
            status_code=502,
            detail="O Tasy retornou dados demais ao localizar o anexo.",
        )
    try:
        data = json.loads(response.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise HTTPException(
            status_code=502,
            detail="O Tasy retornou dados inválidos ao localizar o anexo.",
        ) from error

    record = _find_occurrence_record(data, occurrence_sequence, attachment_sequence)
    if record is None:
        raise HTTPException(status_code=404, detail="Anexo não encontrado no Tasy.")
    return record, base_url, headers, parameters


def _find_occurrence_record(
    value: Any,
    occurrence_sequence: int,
    attachment_sequence: int,
    depth: int = 0,
) -> dict[str, Any] | None:
    if depth > 20:
        return None
    if isinstance(value, dict):
        sequence = _number(value.get("NR_SEQUENCIA"))
        parent_sequence = _number(value.get("NR_SEQ_OCORRENCIA"))
        if sequence == attachment_sequence and parent_sequence == occurrence_sequence:
            return value
        for nested in value.values():
            record = _find_occurrence_record(
                nested, occurrence_sequence, attachment_sequence, depth + 1
            )
            if record:
                return record
    elif isinstance(value, list):
        for nested in value:
            record = _find_occurrence_record(
                nested, occurrence_sequence, attachment_sequence, depth + 1
            )
            if record:
                return record
    return None


def _occurrence_parameters(occurrence_sequence: int) -> dict[str, Any]:
    return {
        "_schematicObjCode": OCCURRENCE_ATTACHMENT_PANEL_CODE,
        "NR_SEQ_OCORRENCIA": occurrence_sequence,
        "isToReloadActivationParameters": True,
        "cdSetorAtendimento": 0,
    }


def _record_value(record: dict[str, Any], field: str) -> Any:
    value = record.get(field)
    if isinstance(value, dict):
        return value.get("value")
    return value


def _number(value: Any) -> int | None:
    if isinstance(value, dict):
        value = value.get("value")
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _upload_occurrence_file(
    base_url: str,
    headers: dict[str, str],
    file_name: str,
    content_type: str,
    content: bytes,
) -> str:
    if not re.fullmatch(
        r"[A-Za-z0-9!#$&^_.+-]+/[A-Za-z0-9!#$&^_.+-]+", content_type or ""
    ):
        content_type = mimetypes.guess_type(file_name)[0] or "application/octet-stream"
    return _upload_tasy_attachment(base_url, headers, file_name, content_type, content)


def _tasy_instant(date_value: str) -> dict[str, str]:
    try:
        local_midnight = datetime.fromisoformat(f"{date_value}T00:00:00-03:00")
    except ValueError as error:
        raise HTTPException(
            status_code=422, detail="Informe uma data válida para o anexo."
        ) from error
    utc_value = local_midnight.astimezone(timezone.utc).isoformat(
        timespec="milliseconds"
    )
    return {
        "@class": "java.time.Instant",
        "tipo": "INSTANT",
        "value": utc_value.replace("+00:00", "Z"),
    }
