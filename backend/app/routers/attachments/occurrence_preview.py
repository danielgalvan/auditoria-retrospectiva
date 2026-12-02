from app.routers.attachments.responses import attachment_preview_response
from app.services.attachments.metadata.audit_attachments_data import get_attachment_file_name
from app.services.attachments.tasy.tasy_attachment_client import get_tasy_attachment
from app.services.observability.audit_event_logging import record_audit_event


def preview_occurrence_attachment(
    connection: str,
    session: dict,
    storage_path: str,
    attachment_sequence: int,
    *,
    endpoint: str,
):
    content, media_type = get_tasy_attachment(connection, session, storage_path)
    file_name = get_attachment_file_name(storage_path)
    record_audit_event(
        connection,
        session,
        category="ACCESS",
        action="occurrence_attachment_previewed",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="OCCURRENCE_ATTACHMENT",
        resource_id=attachment_sequence,
        http_method="GET",
        endpoint=endpoint,
        http_status=200,
    )
    return attachment_preview_response(content, media_type, file_name)
