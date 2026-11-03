"""Upload, download e conversão de arquivos no storage do Tasy."""

import json
import logging
import secrets
from pathlib import PurePosixPath
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request as UrlRequest, urlopen

from fastapi import HTTPException

from app.services.attachments.metadata.audit_attachments_data import (
    get_attachment_file_name,
)
from app.services.attachments.tasy.tasy_attachment_config import (
    IMAGE_CONVERT_PATH_SUFFIX,
    IMAGE_EXTENSIONS,
    MAX_RESPONSE_BYTES,
    OCCURRENCE_ATTACHMENT_FUNCTION_CODE,
    OCCURRENCE_ATTACHMENT_STORAGE_FILE_NAME_LIMIT,
    PDF_CONVERT_PATH_SUFFIX,
    PDF_EXTENSION,
    TASY_APP_URLS,
)
from app.services.attachments.tasy.tasy_attachment_support import (
    _find_file_data,
    _get_download_file_name,
    _read_download_body,
    _validate_storage_path,
)
from app.services.attachments.tasy.tasy_attachment_transport import _decode_tasy_json
from app.services.attachments.tasy.tasy_attachment_transport import (
    _get_schematic_headers,
)
from app.services.auth.tasy.tasy_token_refresh import refresh_tasy_session

_LOGGER = logging.getLogger(__name__)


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
        (
            f"--{boundary}\r\n"
            'Content-Disposition: form-data; name="file"; '
            f'filename="{safe_header_file_name}"\r\n'
            f"Content-Type: {content_type}\r\n\r\n"
        ).encode("utf-8")
        + content
        + f"\r\n--{boundary}--\r\n".encode("ascii")
    )
    upload_headers = {
        key: value for key, value in headers.items() if key.lower() != "content-type"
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


def upload_tasy_occurrence_attachment(
    connection: str,
    session: dict[str, Any],
    file_name: str,
    content_type: str,
    content: bytes,
) -> str:
    """Envia o arquivo ao storage usando o contexto de Cadastros do Tasy."""
    base_url, headers = _get_schematic_headers(connection, session)
    headers["feature-code"] = str(OCCURRENCE_ATTACHMENT_FUNCTION_CODE)
    storage_file_name = _limit_occurrence_storage_file_name(file_name)
    storage_path = _upload_tasy_attachment(
        base_url, headers, storage_file_name, content_type, content
    )
    if len(storage_path) > 255:
        _LOGGER.warning(
            "Locator de anexo do Tasy excede o limite: locator_chars=%s storage_name_chars=%s",
            len(storage_path),
            len(storage_file_name),
        )
    return storage_path


def _limit_occurrence_storage_file_name(file_name: str) -> str:
    """Limita e torna único o nome enviado no locator do campo DS_ANEXO."""
    file_name = PurePosixPath(file_name.replace("\\", "/")).name or "anexo"
    suffix = PurePosixPath(file_name).suffix
    if len(suffix) > 12:
        suffix = f".{suffix[-11:].lstrip('.')}"
    token = secrets.token_hex(4)
    stem_limit = (
        OCCURRENCE_ATTACHMENT_STORAGE_FILE_NAME_LIMIT - len(suffix) - len(token) - 1
    )
    stem = PurePosixPath(file_name).stem[:stem_limit] or "anexo"[:stem_limit]
    return f"{stem}-{token}{suffix}"


def delete_tasy_attachment_file(
    connection: str, session: dict[str, Any], storage_path: str
) -> bool:
    """Remove o arquivo do storage após excluir seu vínculo no Oracle."""
    _validate_storage_path(storage_path)
    refresh_tasy_session(connection, session)
    base_url = TASY_APP_URLS.get(connection)
    token = session.get("token_data", {}).get("access_token")
    if not base_url or not token:
        raise HTTPException(
            status_code=401,
            detail="Faça login novamente para excluir o arquivo do anexo.",
        )

    origin = base_url.removesuffix("/TasyAppServer")
    headers = {
        "Accept": "application/json, text/plain, */*",
        "Authorization": f"BEARER {token}",
        "active-feature-code": "1284",
        "feature-code": str(OCCURRENCE_ATTACHMENT_FUNCTION_CODE),
        "Origin": origin,
        "Referer": f"{origin}/",
        "User-Agent": "Auditorias Tecnicas/1.0",
    }
    cookie_header = session.get("tasy_cookie_header")
    if cookie_header:
        headers["Cookie"] = cookie_header
    encoded_storage_path = quote(storage_path, safe="")
    request = UrlRequest(
        f"{base_url}/resources/files?file={encoded_storage_path}",
        headers=headers,
        method="DELETE",
    )
    try:
        with urlopen(request, timeout=30) as response:
            response.read(4096)
            return True
    except HTTPError as error:
        if error.code == 404:
            return False
        if error.code == 401:
            raise HTTPException(
                status_code=401,
                detail="A sessão do Tasy expirou ao excluir o arquivo do anexo.",
            ) from error
        if error.code == 403:
            raise HTTPException(
                status_code=403,
                detail="O Tasy não autorizou a exclusão do arquivo do anexo.",
            ) from error
        raise HTTPException(
            status_code=502,
            detail="Não foi possível excluir o arquivo do storage do Tasy.",
        ) from error
    except (URLError, TimeoutError) as error:
        raise HTTPException(
            status_code=502,
            detail="Não foi possível conectar ao storage do Tasy para excluir o arquivo.",
        ) from error


def download_tasy_attachment(
    connection: str, session: dict[str, Any], storage_path: str
) -> tuple[bytes, str]:
    """Baixa o arquivo original do Tasy usando as credenciais da sessão do backend."""
    _validate_storage_path(storage_path)
    refresh_tasy_session(connection, session)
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
    refresh_tasy_session(connection, session)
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
                raise HTTPException(
                    status_code=413, detail="O anexo excede o tamanho permitido."
                )
            body = response.read(MAX_RESPONSE_BYTES + 1)
            if len(body) > MAX_RESPONSE_BYTES:
                raise HTTPException(
                    status_code=413, detail="O anexo excede o tamanho permitido."
                )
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
            raise HTTPException(
                status_code=404, detail="Arquivo não encontrado no Tasy."
            ) from error
        raise HTTPException(
            status_code=502, detail="Não foi possível obter o anexo no Tasy."
        ) from error
    except (URLError, TimeoutError) as error:
        raise HTTPException(
            status_code=502, detail="Não foi possível conectar ao Tasy."
        ) from error

    try:
        payload = json.loads(body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        payload = body.decode("utf-8", errors="replace")
    result = _find_file_data(payload)
    if not result:
        raise HTTPException(
            status_code=502, detail="O Tasy não retornou o conteúdo do anexo."
        )
    return result
