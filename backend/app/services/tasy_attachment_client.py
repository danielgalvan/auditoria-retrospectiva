"""Acesso aos arquivos de anexo pelos serviços do Tasy."""

import base64
import binascii
import gzip
import io
import json
import mimetypes
import re
import secrets
import zlib
from email.message import Message
from pathlib import PurePosixPath
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlsplit
from urllib.request import Request as UrlRequest, urlopen

from fastapi import HTTPException

from app.services.audit_attachments_data import get_attachment_file_name

TASY_APP_URLS = {
    "OPS": "https://tasyops.unimedcuritiba.com.br/TasyAppServer",
    "OPS_Projetos": "https://tasyopsprojetos.unimedcuritiba.com.br/TasyAppServer",
}
IMAGE_CONVERT_PATH_SUFFIX = "/resources/service/WImagem/convertPathToBase64"
PDF_CONVERT_PATH_SUFFIX = "/resources/service/WPDFViewer/convertPathToBase64"
ATTACHMENT_PANEL_DATASOURCE_PATH = (
    "/resources/schematic/corplsam/dbpanels/1088627/datasource"
    "?criteria-code=55902&view-code=95507"
)
ATTACHMENT_PANEL_DELETE_PATH = (
    "/resources/schematic/corplsam/dbpanels/1088627/delete?view-code=95507"
)
ATTACHMENT_PANEL_NEW_RECORD_PATH = (
    "/resources/schematic/corplsam/dbpanels/1088627/new-record?view-code=95507"
)
ATTACHMENT_PANEL_PERSIST_PATH = (
    "/resources/schematic/corplsam/dbpanels/1088627/persist?view-code=95507"
)
IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".gif", ".webp"}
PDF_EXTENSION = ".pdf"
MAX_RESPONSE_BYTES = 25 * 1024 * 1024
BASE64_PATTERN = re.compile(r"[A-Za-z0-9_+/-]{48,}={0,2}")


def _supported_file(data: bytes) -> tuple[bytes, str] | None:
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return data, "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return data, "image/jpeg"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return data, "image/gif"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return data, "image/webp"
    if data.startswith(b"%PDF-"):
        return data, "application/pdf"
    if data.startswith(b"PK\x03\x04"):
        return data, "application/octet-stream"
    return None


def _decode_candidate(candidate: str) -> bytes | None:
    value = candidate.strip()
    if value.startswith("data:") and "," in value:
        value = value.split(",", 1)[1]
    value = re.sub(r"\s+", "", value)
    if not value:
        return None
    value += "=" * (-len(value) % 4)
    try:
        return base64.b64decode(value.replace("-", "+").replace("_", "/"), validate=True)
    except (ValueError, binascii.Error):
        return None


def _find_file_data(value: Any, depth: int = 0) -> tuple[bytes, str] | None:
    if depth > 12:
        return None
    if isinstance(value, dict):
        for nested in value.values():
            result = _find_file_data(nested, depth + 1)
            if result:
                return result
    elif isinstance(value, list):
        for nested in value:
            result = _find_file_data(nested, depth + 1)
            if result:
                return result
    elif isinstance(value, str):
        candidates = [value]
        try:
            nested_json = json.loads(value)
        except (json.JSONDecodeError, TypeError):
            nested_json = None
        if isinstance(nested_json, (dict, list)):
            result = _find_file_data(nested_json, depth + 1)
            if result:
                return result
        candidates.extend(BASE64_PATTERN.findall(value))
        for candidate in candidates:
            raw_data = _decode_candidate(candidate)
            if raw_data is None:
                continue
            result = _supported_file(raw_data)
            if result:
                return result
    return None


def _validate_storage_path(storage_path: str) -> None:
    parsed = urlsplit(storage_path)
    if (
        parsed.scheme != "tasy-storage"
        or not parsed.netloc
        or "\r" in storage_path
        or "\n" in storage_path
    ):
        raise HTTPException(status_code=422, detail="Localização do anexo inválida.")


def _read_download_body(response: Any) -> bytes:
    content_length = response.headers.get("Content-Length")
    try:
        declared_length = int(content_length) if content_length else 0
    except ValueError:
        declared_length = 0
    if declared_length > MAX_RESPONSE_BYTES:
        raise HTTPException(status_code=413, detail="O anexo excede o tamanho permitido.")

    body = response.read(MAX_RESPONSE_BYTES + 1)
    if len(body) > MAX_RESPONSE_BYTES:
        raise HTTPException(status_code=413, detail="O anexo excede o tamanho permitido.")

    content_encoding = response.headers.get("Content-Encoding", "").lower().strip()
    if content_encoding in {"gzip", "x-gzip"}:
        try:
            with gzip.GzipFile(fileobj=io.BytesIO(body)) as compressed_response:
                body = compressed_response.read(MAX_RESPONSE_BYTES + 1)
        except (OSError, EOFError, zlib.error) as error:
            raise HTTPException(
                status_code=502,
                detail="O Tasy retornou um arquivo de download inválido.",
            ) from error
    elif content_encoding not in {"", "identity"}:
        raise HTTPException(
            status_code=502,
            detail="O Tasy retornou uma codificação de arquivo não suportada.",
        )

    if len(body) > MAX_RESPONSE_BYTES:
        raise HTTPException(status_code=413, detail="O anexo excede o tamanho permitido.")
    return body


def _sanitize_file_name(file_name: str, fallback: str) -> str:
    sanitized = str(file_name or fallback).replace("\\", "/").rsplit("/", 1)[-1]
    sanitized = "".join(
        character for character in sanitized if character >= " " and character != "\x7f"
    )
    return sanitized.strip()[:255] or fallback


def _get_download_file_name(content_disposition: str, fallback: str) -> str:
    headers = Message()
    headers["Content-Disposition"] = content_disposition
    return _sanitize_file_name(headers.get_filename() or fallback, fallback)


def _find_schematic_attachment_record(
    value: Any, audit_number: int, attachment_sequence: int, depth: int = 0
) -> dict[str, Any] | None:
    if depth > 20:
        return None
    if isinstance(value, dict):
        sequence = value.get("NR_SEQUENCIA")
        analysis = value.get("NR_SEQ_ANALISE")
        if isinstance(sequence, dict):
            sequence = sequence.get("value")
        if isinstance(analysis, dict):
            analysis = analysis.get("value")
        try:
            matches_record = (
                int(sequence) == attachment_sequence and int(analysis) == audit_number
            )
        except (TypeError, ValueError):
            matches_record = False
        if matches_record:
            return value
        for nested in value.values():
            record = _find_schematic_attachment_record(
                nested, audit_number, attachment_sequence, depth + 1
            )
            if record:
                return record
    elif isinstance(value, list):
        for nested in value:
            record = _find_schematic_attachment_record(
                nested, audit_number, attachment_sequence, depth + 1
            )
            if record:
                return record
    return None


def _get_schematic_headers(
    connection: str, session: dict[str, Any]
) -> tuple[str, dict[str, str]]:
    base_url = TASY_APP_URLS.get(connection)
    token = session.get("token_data", {}).get("access_token")
    if not base_url or not token:
        raise HTTPException(
            status_code=401,
            detail="Faça login novamente para acessar os anexos.",
        )

    origin = base_url.removesuffix("/TasyAppServer")
    headers = {
        "Accept": "application/json, text/plain, */*",
        "Authorization": f"BEARER {token}",
        "Content-Type": "application/json;charset=UTF-8",
        "active-feature-code": "1284",
        "feature-code": "1365",
        "feature-route": "corplsam",
        "locale-customization": "all",
        "tasybackendversion": "dev",
        "Origin": origin,
        "Referer": f"{origin}/",
        "User-Agent": "Auditorias Tecnicas/1.0",
    }
    cookie_header = session.get("tasy_cookie_header")
    if cookie_header:
        headers["Cookie"] = cookie_header
    return base_url, headers


def _get_tasy_error_detail(error: HTTPError) -> str:
    raw_body = error.read(4096)
    if not raw_body:
        return ""
    text = raw_body.decode("utf-8", errors="replace").strip()
    try:
        payload = json.loads(text)
    except json.JSONDecodeError:
        payload = None

    detail = ""
    preferred_keys = ("detail", "message", "error", "mensagem", "descricao")

    def find_message(value: Any) -> str:
        if isinstance(value, dict):
            for key in preferred_keys:
                message = value.get(key)
                if isinstance(message, str) and message.strip():
                    return message.strip()
            for nested in value.values():
                message = find_message(nested)
                if message:
                    return message
        elif isinstance(value, list):
            for nested in value:
                message = find_message(nested)
                if message:
                    return message
        return ""

    if payload is not None:
        detail = find_message(payload)
    detail = detail or text
    detail = re.sub(
        r"(?i)bearer[\s+]+[A-Za-z0-9._~-]{24,}", "Bearer [oculto]", detail
    )
    detail = re.sub(
        r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b",
        "[token oculto]",
        detail,
    )
    return detail[:500]


def _post_tasy_json(
    url: str,
    headers: dict[str, str],
    payload: dict[str, Any],
    action: str = "excluir o anexo",
) -> bytes:
    request = UrlRequest(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    try:
        with urlopen(request, timeout=30) as response:
            return response.read(MAX_RESPONSE_BYTES + 1)
    except HTTPError as error:
        if error.code == 401:
            raise HTTPException(
                status_code=401,
                detail=f"A sessão do Tasy expirou. Faça login novamente para {action}.",
            ) from error
        if error.code == 403:
            raise HTTPException(
                status_code=403,
                detail=f"O Tasy não autorizou {action}.",
            ) from error
        if error.code == 404:
            raise HTTPException(
                status_code=404,
                detail="Anexo não encontrado no Tasy.",
            ) from error
        tasy_detail = _get_tasy_error_detail(error)
        detail = f"Não foi possível {action} no Tasy (HTTP {error.code})."
        if tasy_detail:
            detail = f"{detail} Detalhe informado pelo Tasy: {tasy_detail}"
        raise HTTPException(
            status_code=502,
            detail=detail,
        ) from error
    except (URLError, TimeoutError) as error:
        raise HTTPException(
            status_code=502,
            detail=f"Não foi possível conectar ao Tasy para {action}.",
        ) from error


def _decode_tasy_json(body: bytes, detail: str) -> Any:
    if len(body) > MAX_RESPONSE_BYTES:
        raise HTTPException(status_code=502, detail=detail)
    try:
        return json.loads(body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise HTTPException(status_code=502, detail=detail) from error


def _normalize_tasy_persist_value(value: Any) -> Any:
    if isinstance(value, list):
        return [_normalize_tasy_persist_value(item) for item in value]
    if not isinstance(value, dict):
        return value

    normalized = {
        key: _normalize_tasy_persist_value(item) for key, item in value.items()
    }
    if normalized.get("@class") == "java.time.Instant":
        if "tipo" in normalized and "type" not in normalized:
            normalized["type"] = normalized.pop("tipo")
        instant_value = normalized.get("value")
        if (
            isinstance(instant_value, str)
            and instant_value.endswith("Z")
            and "." not in instant_value.rsplit("Z", 1)[0]
        ):
            normalized["value"] = f"{instant_value[:-1]}.000Z"
    return normalized


def _upload_tasy_attachment(
    base_url: str,
    headers: dict[str, str],
    file_name: str,
    content_type: str,
    content: bytes,
) -> str:
    boundary = f"----CodexAttachment{secrets.token_hex(18)}"
    safe_header_file_name = file_name.replace("\\", "\\\\").replace('"', '\\"')
    body = (
        f"--{boundary}\r\n"
        'Content-Disposition: form-data; name="file"; '
        f'filename="{safe_header_file_name}"\r\n'
        f"Content-Type: {content_type}\r\n\r\n"
    ).encode("utf-8") + content + f"\r\n--{boundary}--\r\n".encode("ascii")
    upload_headers = {
        key: value
        for key, value in headers.items()
        if key.lower() != "content-type"
    }
    upload_headers.update(
        {
            "Accept": "*/*",
            "Content-Type": f"multipart/form-data; boundary={boundary}",
            "Content-Length": str(len(body)),
        }
    )
    request = UrlRequest(
        f"{base_url}/resources/files",
        data=body,
        headers=upload_headers,
        method="POST",
    )
    try:
        with urlopen(request, timeout=60) as response:
            response_body = response.read(1024 * 1024)
    except HTTPError as error:
        if error.code == 401:
            raise HTTPException(
                status_code=401,
                detail="A sessão do Tasy expirou. Faça login novamente para adicionar o anexo.",
            ) from error
        if error.code == 403:
            raise HTTPException(
                status_code=403,
                detail="O Tasy não autorizou o envio deste anexo.",
            ) from error
        raise HTTPException(
            status_code=502,
            detail="Não foi possível enviar o arquivo ao storage do Tasy.",
        ) from error
    except (URLError, TimeoutError) as error:
        raise HTTPException(
            status_code=502,
            detail="Não foi possível conectar ao storage do Tasy.",
        ) from error

    uploaded = _decode_tasy_json(
        response_body, "O Tasy retornou uma localização de arquivo inválida."
    )
    if isinstance(uploaded, list):
        storage_path = uploaded[0] if uploaded else None
    elif isinstance(uploaded, str):
        storage_path = uploaded
    elif isinstance(uploaded, dict):
        storage_path = uploaded.get("file") or uploaded.get("stored")
    else:
        storage_path = None
    if not isinstance(storage_path, str):
        raise HTTPException(
            status_code=502,
            detail="O Tasy não retornou a localização do arquivo enviado.",
        )
    _validate_storage_path(storage_path)
    return storage_path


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


def download_tasy_attachment(
    connection: str, session: dict[str, Any], storage_path: str
) -> tuple[bytes, str]:
    """Baixa o arquivo original do Tasy usando as credenciais da sessão do backend."""
    _validate_storage_path(storage_path)
    base_url = TASY_APP_URLS.get(connection)
    token = session.get("token_data", {}).get("access_token")
    if not base_url or not token:
        raise HTTPException(
            status_code=401,
            detail="Faça login novamente para baixar o anexo.",
        )

    origin = base_url.removesuffix("/TasyAppServer")
    fallback_file_name = get_attachment_file_name(storage_path)
    encoded_storage_path = quote(storage_path, safe="")
    headers = {
        "Accept": "*/*",
        "Accept-Encoding": "identity",
        "Authorization": f"BEARER {token}",
        "Origin": origin,
        "Referer": f"{origin}/",
        "User-Agent": "Auditorias Tecnicas/1.0",
    }
    cookie_header = session.get("tasy_cookie_header")
    if cookie_header:
        headers["Cookie"] = cookie_header
    request = UrlRequest(
        f"{base_url}/resources/files?file={encoded_storage_path}",
        headers=headers,
        method="GET",
    )

    try:
        with urlopen(request, timeout=30) as response:
            content = _read_download_body(response)
            response_type = (
                response.headers.get("Content-Type", "")
                .split(";", 1)[0]
                .strip()
                .lower()
            )
            if not content or response_type in {
                "application/json",
                "text/html",
                "application/xhtml+xml",
            }:
                raise HTTPException(
                    status_code=502,
                    detail="O Tasy não retornou o conteúdo esperado para download.",
                )
            file_name = _get_download_file_name(
                response.headers.get("Content-Disposition", ""),
                fallback_file_name,
            )
            return content, file_name
    except HTTPError as error:
        if error.code == 401:
            raise HTTPException(
                status_code=401,
                detail="A sessão do Tasy expirou. Faça login novamente para baixar o anexo.",
            ) from error
        if error.code == 403:
            raise HTTPException(
                status_code=403,
                detail="O Tasy não autorizou o acesso a este anexo.",
            ) from error
        if error.code == 404:
            raise HTTPException(
                status_code=404,
                detail="Arquivo não encontrado no Tasy.",
            ) from error
        raise HTTPException(
            status_code=502,
            detail="Não foi possível baixar o anexo do Tasy.",
        ) from error
    except (URLError, TimeoutError) as error:
        raise HTTPException(
            status_code=502,
            detail="Não foi possível conectar ao Tasy.",
        ) from error


def get_tasy_attachment(
    connection: str, session: dict[str, Any], storage_path: str
) -> tuple[bytes, str]:
    """Baixa o anexo usando somente as credenciais mantidas na sessão do backend."""
    _validate_storage_path(storage_path)
    base_url = TASY_APP_URLS.get(connection)
    token = session.get("token_data", {}).get("access_token")
    if not base_url or not token:
        raise HTTPException(
            status_code=401,
            detail="Faça login novamente para acessar o anexo.",
        )

    origin = base_url.removesuffix("/TasyAppServer")
    file_name = get_attachment_file_name(storage_path)
    extension = PurePosixPath(file_name).suffix.lower()
    if extension == PDF_EXTENSION:
        convert_path_suffix = PDF_CONVERT_PATH_SUFFIX
    elif extension in IMAGE_EXTENSIONS:
        convert_path_suffix = IMAGE_CONVERT_PATH_SUFFIX
    else:
        raise HTTPException(
            status_code=415,
            detail=(
                "A prévia está disponível para imagens e PDF. "
                "Use o botão Baixar para obter os demais formatos."
            ),
        )
    headers = {
        "Accept": "application/json, text/plain, */*",
        "Authorization": f"BEARER {token}",
        "Content-Type": "application/json;charset=UTF-8",
        "active-feature-code": "1284",
        "feature-code": "1365",
        "feature-route": "corplsam",
        "locale-customization": "all",
        "tasybackendversion": "dev",
        "Origin": origin,
        "Referer": f"{origin}/",
        "User-Agent": "Auditorias Tecnicas/1.0",
    }
    cookie_header = session.get("tasy_cookie_header")
    if cookie_header:
        headers["Cookie"] = cookie_header
    request = UrlRequest(
        f"{base_url}{convert_path_suffix}",
        data=json.dumps([{"tipo": "String", "valor": storage_path}]).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    try:
        with urlopen(request, timeout=30) as response:
            content_length = response.headers.get("Content-Length")
            try:
                declared_length = int(content_length) if content_length else 0
            except ValueError:
                declared_length = 0
            if declared_length > MAX_RESPONSE_BYTES:
                raise HTTPException(status_code=413, detail="O anexo excede o tamanho permitido.")
            body = response.read(MAX_RESPONSE_BYTES + 1)
            if len(body) > MAX_RESPONSE_BYTES:
                raise HTTPException(status_code=413, detail="O anexo excede o tamanho permitido.")
    except HTTPError as error:
        if error.code == 401:
            raise HTTPException(
                status_code=401,
                detail="A sessão do Tasy expirou. Faça login novamente para visualizar o anexo.",
            ) from error
        if error.code == 403:
            raise HTTPException(
                status_code=403,
                detail="O Tasy não autorizou o acesso a este anexo.",
            ) from error
        if error.code == 404:
            raise HTTPException(status_code=404, detail="Arquivo não encontrado no Tasy.") from error
        raise HTTPException(status_code=502, detail="Não foi possível obter o anexo no Tasy.") from error
    except (URLError, TimeoutError) as error:
        raise HTTPException(status_code=502, detail="Não foi possível conectar ao Tasy.") from error

    try:
        payload = json.loads(body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        payload = body.decode("utf-8", errors="replace")
    result = _find_file_data(payload)
    if not result:
        raise HTTPException(status_code=502, detail="O Tasy não retornou o conteúdo do anexo.")
    return result
