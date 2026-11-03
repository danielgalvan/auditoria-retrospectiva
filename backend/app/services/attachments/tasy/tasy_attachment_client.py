"""Interface pública para operações de anexos do Tasy."""

from app.services.attachments.tasy.tasy_attachment_config import MAX_RESPONSE_BYTES
from app.services.attachments.tasy.tasy_attachment_panel import (
    add_tasy_attachment,
    delete_tasy_attachment,
)
from app.services.attachments.tasy.tasy_attachment_storage import (
    delete_tasy_attachment_file,
    download_tasy_attachment,
    get_tasy_attachment,
    upload_tasy_occurrence_attachment,
)

__all__ = [
    "MAX_RESPONSE_BYTES",
    "add_tasy_attachment",
    "delete_tasy_attachment",
    "delete_tasy_attachment_file",
    "download_tasy_attachment",
    "get_tasy_attachment",
    "upload_tasy_occurrence_attachment",
]
