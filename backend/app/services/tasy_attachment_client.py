"""Acesso ao conteúdo de anexos pelos serviços de imagem e PDF do Tasy."""

import base64
import binascii
import json
import re
from pathlib import PurePosixPath
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request as UrlRequest, urlopen

from fastapi import HTTPException

from app.services.audit_attachments_data import get_attachment_file_name

TASY_APP_URLS = {
    "OPS": "https://tasyops.unimedcuritiba.com.br/TasyAppServer",
    "OPS_Projetos": "https://tasyopsprojetos.unimedcuritiba.com.br/TasyAppServer",
}
IMAGE_CONVERT_PATH_SUFFIX = "/resources/service/WImagem/convertPathToBase64"
PDF_CONVERT_PATH_SUFFIX = "/resources/service/WPDFViewer/convertPathToBase64"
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
                "O download dos demais formatos será tratado em outra etapa."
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
