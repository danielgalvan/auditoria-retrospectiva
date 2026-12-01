"""Orquestra gravação Oracle, storage Tasy e auditoria dos anexos de ocorrência."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from typing import Any, Callable

from fastapi import HTTPException, UploadFile


@dataclass(frozen=True)
class OccurrenceAttachmentWorkflowDependencies:
    read_upload: Callable[[UploadFile], tuple[str, bytes]]
    display_name: Callable[[str | None, str], str]
    parse_attached_at: Callable[[str | None], date | None]
    file_extension: Callable[[str | None], str]
    try_delete_storage_file: Callable[[str, dict[str, Any], str | None], bool]
    upload_to_storage: Callable[[str, dict[str, Any], str, str, bytes], str]
    managed_user_connection: Callable[..., Any]
    get_attachments: Callable[[Any, int], list[dict[str, Any]]]
    save_attachment: Callable[..., int]
    update_attachment: Callable[..., str | None]
    delete_attachment: Callable[..., str | None]
    record_audit_event: Callable[..., Any]


def add_occurrence_attachment(
    occurrence_sequence: int,
    file: UploadFile,
    display_name: str | None,
    attached_at: str | None,
    connection: str,
    session: dict[str, Any],
    dependencies: OccurrenceAttachmentWorkflowDependencies,
) -> dict[str, Any]:
    file_name, content = dependencies.read_upload(file)
    safe_display_name = dependencies.display_name(display_name, file_name)
    attachment_date = dependencies.parse_attached_at(attached_at)
    if attachment_date is None:
        raise HTTPException(status_code=422, detail="Informe a data do anexo.")

    storage_path = dependencies.upload_to_storage(
        connection,
        session,
        file_name,
        file.content_type or "application/octet-stream",
        content,
    )
    try:
        with dependencies.managed_user_connection(connection, session) as db_connection:
            sequence = dependencies.save_attachment(
                db_connection,
                occurrence_sequence,
                safe_display_name,
                attachment_date,
                storage_path,
                session["username"],
            )
    except LookupError as error:
        dependencies.try_delete_storage_file(connection, session, storage_path)
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        dependencies.try_delete_storage_file(connection, session, storage_path)
        raise HTTPException(status_code=422, detail=str(error)) from error
    except Exception:
        dependencies.try_delete_storage_file(connection, session, storage_path)
        raise

    with dependencies.managed_user_connection(connection, session) as db_connection:
        attachment = next(
            (
                item
                for item in dependencies.get_attachments(
                    db_connection, occurrence_sequence
                )
                if item["sequence"] == sequence
            ),
            None,
        )
    if attachment is None:
        raise HTTPException(
            status_code=502,
            detail="O Tasy não confirmou a gravação do anexo da ocorrência.",
        )

    dependencies.record_audit_event(
        connection,
        session,
        category="CHANGE",
        action="occurrence_attachment_added",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="OCCURRENCE_ATTACHMENT",
        resource_id=sequence,
        http_method="POST",
        endpoint="/occurrence-catalogs/{occurrence_sequence}/attachments",
        http_status=201,
        details={"file_extension": dependencies.file_extension(file_name)},
    )
    return attachment


def update_occurrence_attachment(
    occurrence_sequence: int,
    attachment_sequence: int,
    file: UploadFile | None,
    display_name: str | None,
    attached_at: str | None,
    connection: str,
    session: dict[str, Any],
    dependencies: OccurrenceAttachmentWorkflowDependencies,
) -> dict[str, Any]:
    if display_name is None and attached_at is None and file is None:
        raise HTTPException(
            status_code=422, detail="Informe ao menos um dado para atualizar."
        )

    safe_display_name = (
        dependencies.display_name(display_name, "")
        if display_name is not None
        else None
    )
    attachment_date = dependencies.parse_attached_at(attached_at)
    file_name = None
    content = None
    new_storage_path = None
    if file is not None:
        file_name, content = dependencies.read_upload(file)
        content_type = file.content_type or "application/octet-stream"
        new_storage_path = dependencies.upload_to_storage(
            connection, session, file_name, content_type, content
        )

    try:
        with dependencies.managed_user_connection(connection, session) as db_connection:
            previous_storage_path = dependencies.update_attachment(
                db_connection,
                occurrence_sequence,
                attachment_sequence,
                safe_display_name,
                attachment_date,
                new_storage_path,
                session["username"],
            )
    except LookupError as error:
        if new_storage_path:
            dependencies.try_delete_storage_file(connection, session, new_storage_path)
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        if new_storage_path:
            dependencies.try_delete_storage_file(connection, session, new_storage_path)
        raise HTTPException(status_code=422, detail=str(error)) from error
    except Exception:
        if new_storage_path:
            dependencies.try_delete_storage_file(connection, session, new_storage_path)
        raise

    storage_cleanup_pending = bool(
        new_storage_path
        and previous_storage_path
        and previous_storage_path != new_storage_path
        and not dependencies.try_delete_storage_file(
            connection, session, previous_storage_path
        )
    )
    with dependencies.managed_user_connection(connection, session) as db_connection:
        updated_attachment = next(
            (
                item
                for item in dependencies.get_attachments(
                    db_connection, occurrence_sequence
                )
                if item["sequence"] == attachment_sequence
            ),
            None,
        )
    if updated_attachment is None or (
        safe_display_name is not None
        and updated_attachment["displayName"] != safe_display_name
    ):
        raise HTTPException(
            status_code=502,
            detail="O Tasy não confirmou a atualização do anexo da ocorrência.",
        )

    dependencies.record_audit_event(
        connection,
        session,
        category="CHANGE",
        action="occurrence_attachment_updated",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="OCCURRENCE_ATTACHMENT",
        resource_id=attachment_sequence,
        http_method="PUT",
        endpoint="/occurrence-catalogs/{occurrence_sequence}/attachments/{attachment_sequence}",
        http_status=200,
        details={
            **(
                {"file_extension": dependencies.file_extension(file_name)}
                if file_name
                else {}
            ),
            "storage_cleanup_pending": storage_cleanup_pending,
        },
    )
    return {**updated_attachment, "storageCleanupPending": storage_cleanup_pending}


def delete_occurrence_attachment(
    occurrence_sequence: int,
    attachment_sequence: int,
    connection: str,
    session: dict[str, Any],
    dependencies: OccurrenceAttachmentWorkflowDependencies,
) -> dict[str, bool]:
    try:
        with dependencies.managed_user_connection(connection, session) as db_connection:
            storage_path = dependencies.delete_attachment(
                db_connection,
                occurrence_sequence,
                attachment_sequence,
                session["username"],
            )
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    storage_cleanup_pending = bool(
        storage_path
        and not dependencies.try_delete_storage_file(connection, session, storage_path)
    )
    with dependencies.managed_user_connection(
        connection, session
    ) as verification_connection:
        attachment_remains = any(
            item["sequence"] == attachment_sequence
            for item in dependencies.get_attachments(
                verification_connection, occurrence_sequence
            )
        )
    if attachment_remains:
        raise HTTPException(
            status_code=502,
            detail="O Tasy não confirmou a exclusão do registro do anexo.",
        )

    dependencies.record_audit_event(
        connection,
        session,
        category="CHANGE",
        action="occurrence_attachment_deleted",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="OCCURRENCE_ATTACHMENT",
        resource_id=attachment_sequence,
        http_method="DELETE",
        endpoint="/occurrence-catalogs/{occurrence_sequence}/attachments/{attachment_sequence}",
        http_status=200,
        details={"storage_cleanup_pending": storage_cleanup_pending},
    )
    return {"deleted": True, "storageCleanupPending": storage_cleanup_pending}
