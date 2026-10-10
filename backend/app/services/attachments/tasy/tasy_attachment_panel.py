"""Operações de inclusão e exclusão no painel de anexos do Tasy."""

import json
import mimetypes
import re
from typing import Any

from fastapi import HTTPException

from app.services.attachments.tasy.tasy_attachment_config import (
    ATTACHMENT_PANEL_DATASOURCE_PATH,
    ATTACHMENT_PANEL_DELETE_PATH,
    ATTACHMENT_PANEL_NEW_RECORD_PATH,
    ATTACHMENT_PANEL_PERSIST_PATH,
    MAX_RESPONSE_BYTES,
)
from app.services.attachments.tasy.tasy_attachment_storage import _upload_tasy_attachment
from app.services.attachments.tasy.tasy_attachment_support import (
    _find_schematic_attachment_record,
    _normalize_tasy_persist_value,
    _validate_storage_path,
)
from app.services.attachments.tasy.tasy_attachment_transport import (
    _decode_tasy_json,
    _get_schematic_headers,
    _post_tasy_json,
)


def add_tasy_attachment(
    connection: str,
    session: dict[str, Any],
    audit_number: int,
    file_name: str,
    content_type: str,
    content: bytes,
) -> int:
    """Envia um arquivo ao storage e cria seu vínculo no painel de anexos."""
    base_url, headers = _get_schematic_headers(connection, session)
    parameters = {
        "_schematicObjCode": 1088627,
        "NR_SEQ_ANALISE": audit_number,
        "isToReloadActivationParameters": True,
        "cdSetorAtendimento": 0,
    }
    new_record_payload = {
        "acao": "NEW_RECORD",
        "functionVariables": {},
        "lookupActivatorParameters": {},
        "paramsByName": parameters,
        "tableName": "PLS_ANALISE_CONTA_ANEXO",
    }
    new_record_body = _post_tasy_json(
        f"{base_url}{ATTACHMENT_PANEL_NEW_RECORD_PATH}",
        headers,
        new_record_payload,
        action="preparar o novo anexo",
    )
    new_record_response = _decode_tasy_json(
        new_record_body, "O Tasy retornou dados inválidos para o novo anexo."
    )
    new_record_data = (
        new_record_response.get("dados")
        if isinstance(new_record_response, dict)
        else None
    )
    if not isinstance(new_record_data, dict):
        raise HTTPException(
            status_code=502,
            detail="O Tasy não retornou os dados para criar o anexo.",
        )
    record = new_record_data.get("registro")
    response_parameters = new_record_data.get("paramsByName")
    if not isinstance(record, dict) or not isinstance(response_parameters, dict):
        raise HTTPException(
            status_code=502,
            detail="O Tasy não retornou os campos necessários para criar o anexo.",
        )
    try:
        sequence = int(record.get("NR_SEQUENCIA"))
        record_audit_number = int(record.get("NR_SEQ_ANALISE"))
    except (TypeError, ValueError) as error:
        raise HTTPException(
            status_code=502,
            detail="O Tasy retornou a sequência do anexo inválida.",
        ) from error
    if record_audit_number != audit_number:
        raise HTTPException(
            status_code=502,
            detail="O Tasy preparou o anexo para outra análise.",
        )

    guessed_content_type = mimetypes.guess_type(file_name)[0]
    if not re.fullmatch(
        r"[A-Za-z0-9!#$&^_.+-]+/[A-Za-z0-9!#$&^_.+-]+", content_type or ""
    ):
        content_type = guessed_content_type or "application/octet-stream"
    storage_path = _upload_tasy_attachment(
        base_url, headers, file_name, content_type, content
    )
    params_by_name = dict(response_parameters)
    params_by_name.update(parameters)
    registro = _normalize_tasy_persist_value(record)
    registro["DS_ARQUIVO"] = storage_path
    registro_old = _normalize_tasy_persist_value(record)
    registro_old["_NEW_RECORD"] = True
    persist_payload = {
        "acao": "INSERT",
        "attachedFile": {
            "DS_ARQUIVO": {
                "attribute": "DS_ARQUIVO",
                "file": storage_path,
                "saveOnBase": False,
                "stored": storage_path,
            }
        },
        "functionVariables": {},
        "lookupActivatorParameters": {},
        "paramsByName": params_by_name,
        "registro": registro,
        "registroOld": registro_old,
        "tableName": "PLS_ANALISE_CONTA_ANEXO",
    }
    persist_body = _post_tasy_json(
        f"{base_url}{ATTACHMENT_PANEL_PERSIST_PATH}",
        headers,
        persist_payload,
        action="salvar o novo anexo",
    )
    _decode_tasy_json(
        persist_body, "O Tasy retornou uma resposta inválida ao salvar o anexo."
    )
    return sequence


def delete_tasy_attachment(
    connection: str,
    session: dict[str, Any],
    audit_number: int,
    attachment_sequence: int,
    storage_path: str | None,
) -> None:
    """Exclui o registro no painel do Tasy e o arquivo, quando houver."""
    if storage_path:
        _validate_storage_path(storage_path)
    base_url, headers = _get_schematic_headers(connection, session)
    parameters = {
        "_schematicObjCode": 1088627,
        "NR_SEQ_ANALISE": audit_number,
        "isToReloadActivationParameters": True,
    }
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
    datasource = _post_tasy_json(
        f"{base_url}{ATTACHMENT_PANEL_DATASOURCE_PATH}", headers, datasource_payload
    )
    if len(datasource) > MAX_RESPONSE_BYTES:
        raise HTTPException(
            status_code=502,
            detail="O Tasy retornou dados demais ao localizar o anexo.",
        )
    try:
        datasource_data = json.loads(datasource.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise HTTPException(
            status_code=502,
            detail="O Tasy retornou dados inválidos ao localizar o anexo.",
        ) from error

    record = _find_schematic_attachment_record(
        datasource_data, audit_number, attachment_sequence
    )
    if not record or (record.get("DS_ARQUIVO") or None) != (storage_path or None):
        raise HTTPException(
            status_code=404,
            detail="Anexo não encontrado no painel do Tasy.",
        )

    delete_payload = {
        "acao": "DELETE",
        "functionVariables": {},
        "lookupActivatorParameters": {},
        "paramsByName": parameters,
        "records": [record],
        "registro": {key: value for key, value in record.items() if key != "_hashCode"},
        "registroOld": None,
        "tableName": "PLS_ANALISE_CONTA_ANEXO",
    }
    _post_tasy_json(
        f"{base_url}{ATTACHMENT_PANEL_DELETE_PATH}", headers, delete_payload
    )
