"""Fachada compatível para as operações de arquivos do storage do Tasy."""

from __future__ import annotations

import logging
from typing import Any
from urllib.request import urlopen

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
from app.services.attachments.tasy.tasy_attachment_preview import (
    get_tasy_attachment as _get_tasy_attachment,
)
from app.services.attachments.tasy.tasy_attachment_support import (
    _find_file_data,
    _get_download_file_name,
    _read_download_body,
    _validate_storage_path,
)
from app.services.attachments.tasy.tasy_attachment_transfer import (
    delete_tasy_attachment_file as _delete_tasy_attachment_file,
    download_tasy_attachment as _download_tasy_attachment,
)
from app.services.attachments.tasy.tasy_attachment_transport import (
    _decode_tasy_json,
    _get_schematic_headers,
)
from app.services.attachments.tasy.tasy_attachment_upload import (
    limit_occurrence_storage_file_name as _limit_storage_file_name,
    upload_tasy_attachment as _upload_attachment,
    upload_occurrence_attachment as _upload_occurrence_attachment,
)
from app.services.auth.tasy.tasy_token_refresh import refresh_tasy_session

_LOGGER = logging.getLogger(__name__)

__all__ = [
    "IMAGE_CONVERT_PATH_SUFFIX",
    "IMAGE_EXTENSIONS",
    "MAX_RESPONSE_BYTES",
    "OCCURRENCE_ATTACHMENT_FUNCTION_CODE",
    "OCCURRENCE_ATTACHMENT_STORAGE_FILE_NAME_LIMIT",
    "PDF_CONVERT_PATH_SUFFIX",
    "PDF_EXTENSION",
    "TASY_APP_URLS",
    "_limit_occurrence_storage_file_name",
    "_upload_tasy_attachment",
    "delete_tasy_attachment_file",
    "download_tasy_attachment",
    "get_tasy_attachment",
    "upload_tasy_occurrence_attachment",
]


def _upload_tasy_attachment(
    base_url: str,
    headers: dict[str, str],
    file_name: str,
    content_type: str,
    content: bytes,
) -> str:
    return _upload_attachment(
        base_url,
        headers,
        file_name,
        content_type,
        content,
        open_url=urlopen,
        decode_response=_decode_tasy_json,
        validate_storage_path=_validate_storage_path,
    )


def upload_tasy_occurrence_attachment(
    connection: str,
    session: dict[str, Any],
    file_name: str,
    content_type: str,
    content: bytes,
) -> str:
    return _upload_occurrence_attachment(
        connection,
        session,
        file_name,
        content_type,
        content,
        get_schematic_headers=_get_schematic_headers,
        upload_file=_upload_tasy_attachment,
        limit_file_name=_limit_occurrence_storage_file_name,
        logger=_LOGGER,
    )


def _limit_occurrence_storage_file_name(file_name: str) -> str:
    return _limit_storage_file_name(file_name)


def delete_tasy_attachment_file(
    connection: str, session: dict[str, Any], storage_path: str
) -> bool:
    return _delete_tasy_attachment_file(
        connection,
        session,
        storage_path,
        open_url=urlopen,
        refresh_session=refresh_tasy_session,
        validate_storage_path=_validate_storage_path,
    )


def download_tasy_attachment(
    connection: str, session: dict[str, Any], storage_path: str
) -> tuple[bytes, str]:
    return _download_tasy_attachment(
        connection,
        session,
        storage_path,
        open_url=urlopen,
        refresh_session=refresh_tasy_session,
        validate_storage_path=_validate_storage_path,
        get_attachment_file_name=get_attachment_file_name,
        read_download_body=_read_download_body,
        get_download_file_name=_get_download_file_name,
    )


def get_tasy_attachment(
    connection: str, session: dict[str, Any], storage_path: str
) -> tuple[bytes, str]:
    return _get_tasy_attachment(
        connection,
        session,
        storage_path,
        open_url=urlopen,
        refresh_session=refresh_tasy_session,
        validate_storage_path=_validate_storage_path,
        get_attachment_file_name=get_attachment_file_name,
        find_file_data=_find_file_data,
    )
