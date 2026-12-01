from contextlib import nullcontext
from datetime import date
from io import BytesIO

import pytest
from fastapi import HTTPException, UploadFile

from app.services.admin.catalogs.occurrence_attachment_workflow import (
    OccurrenceAttachmentWorkflowDependencies,
    add_occurrence_attachment,
    delete_occurrence_attachment,
    update_occurrence_attachment,
)


def make_dependencies(
    *,
    rows=None,
    save_error=None,
    update_error=None,
    delete_error=None,
    confirm_saved=True,
    remove_on_delete=True,
):
    state = {
        "rows": rows if rows is not None else [],
        "save_error": save_error,
        "update_error": update_error,
        "delete_error": delete_error,
        "confirm_saved": confirm_saved,
        "remove_on_delete": remove_on_delete,
        "cleanup_results": {},
        "uploaded": [],
        "events": [],
    }

    def upload(*args):
        path = f"storage/{args[2]}"
        state["uploaded"].append(path)
        return path

    def save(_connection, occurrence_sequence, display_name, attached_at, path, _username):
        if state["save_error"]:
            raise state["save_error"]
        sequence = 21
        state["rows"][:] = [
            {
                "sequence": sequence,
                "occurrenceSequence": occurrence_sequence,
                "displayName": display_name,
                "attachedAt": attached_at,
                "storagePath": path,
            }
        ]
        return sequence

    def update(
        _connection,
        occurrence_sequence,
        attachment_sequence,
        display_name,
        attached_at,
        path,
        _username,
    ):
        if state["update_error"]:
            raise state["update_error"]
        row = state["rows"][0]
        row["occurrenceSequence"] = occurrence_sequence
        if display_name is not None:
            row["displayName"] = display_name
        if attached_at is not None:
            row["attachedAt"] = attached_at
        if path is not None:
            row["storagePath"] = path
        return "storage/old.pdf" if path is not None else None

    def delete(_connection, _occurrence_sequence, _attachment_sequence, _username):
        if state["delete_error"]:
            raise state["delete_error"]
        if state["remove_on_delete"]:
            state["rows"].clear()
        return "storage/old.pdf"

    dependencies = OccurrenceAttachmentWorkflowDependencies(
        read_upload=lambda file: (file.filename, file.file.read()),
        display_name=lambda display_name, file_name: display_name or file_name,
        parse_attached_at=lambda value: date.fromisoformat(value) if value else None,
        file_extension=lambda file_name: file_name.rsplit(".", 1)[-1].lower(),
        try_delete_storage_file=lambda _connection, _session, path: state[
            "cleanup_results"
        ].get(path, True),
        upload_to_storage=upload,
        managed_user_connection=lambda *_args: nullcontext(object()),
        get_attachments=lambda _connection, _sequence: state["rows"]
        if state["confirm_saved"]
        else [],
        save_attachment=save,
        update_attachment=update,
        delete_attachment=delete,
        record_audit_event=lambda *args, **kwargs: state["events"].append(
            (args, kwargs)
        ),
    )
    return dependencies, state


def upload_file(name="document.pdf"):
    return UploadFile(filename=name, file=BytesIO(b"file content"))


def test_add_occurrence_attachment_uploads_saves_and_records_event():
    dependencies, state = make_dependencies()

    result = add_occurrence_attachment(
        1034,
        upload_file(),
        "Manual do item",
        "2026-11-05",
        "OPS",
        {"username": "t3590"},
        dependencies,
    )

    assert result["displayName"] == "Manual do item"
    assert result["storagePath"] == "storage/document.pdf"
    assert state["events"][0][1]["action"] == "occurrence_attachment_added"
    assert state["events"][0][1]["details"] == {"file_extension": "pdf"}


def test_add_occurrence_attachment_rejects_missing_date_before_uploading():
    dependencies, state = make_dependencies()

    with pytest.raises(HTTPException) as error:
        add_occurrence_attachment(
            1034,
            upload_file(),
            None,
            None,
            "OPS",
            {"username": "t3590"},
            dependencies,
        )

    assert error.value.status_code == 422
    assert state["uploaded"] == []


def test_add_occurrence_attachment_cleans_up_storage_when_oracle_rejects_write():
    dependencies, state = make_dependencies(save_error=ValueError("data inválida"))
    state["cleanup_results"]["storage/document.pdf"] = True

    with pytest.raises(HTTPException) as error:
        add_occurrence_attachment(
            1034,
            upload_file(),
            None,
            "2026-11-05",
            "OPS",
            {"username": "t3590"},
            dependencies,
        )

    assert error.value.status_code == 422
    assert state["events"] == []


def test_add_occurrence_attachment_fails_when_saved_row_cannot_be_confirmed():
    dependencies, _state = make_dependencies(confirm_saved=False)

    with pytest.raises(HTTPException) as error:
        add_occurrence_attachment(
            1034,
            upload_file(),
            None,
            "2026-11-05",
            "OPS",
            {"username": "t3590"},
            dependencies,
        )

    assert error.value.status_code == 502


def test_update_occurrence_attachment_requires_a_changed_field():
    dependencies, _state = make_dependencies()

    with pytest.raises(HTTPException) as error:
        update_occurrence_attachment(
            1034, 21, None, None, None, "OPS", {"username": "t3590"}, dependencies
        )

    assert error.value.status_code == 422


def test_update_occurrence_attachment_reports_pending_old_file_cleanup():
    dependencies, state = make_dependencies(
        rows=[{"sequence": 21, "displayName": "Novo nome", "storagePath": "new"}]
    )
    state["cleanup_results"]["storage/old.pdf"] = False

    result = update_occurrence_attachment(
        1034,
        21,
        upload_file("replacement.pdf"),
        "Novo nome",
        "2026-11-05",
        "OPS",
        {"username": "t3590"},
        dependencies,
    )

    assert result["storageCleanupPending"] is True
    assert state["events"][0][1]["action"] == "occurrence_attachment_updated"
    assert state["events"][0][1]["details"] == {
        "file_extension": "pdf",
        "storage_cleanup_pending": True,
    }


def test_update_occurrence_attachment_cleans_new_file_after_oracle_error():
    dependencies, state = make_dependencies(
        rows=[{"sequence": 21, "displayName": "Atual"}],
        update_error=LookupError("Anexo não encontrado"),
    )

    with pytest.raises(HTTPException) as error:
        update_occurrence_attachment(
            1034,
            21,
            upload_file("replacement.pdf"),
            None,
            None,
            "OPS",
            {"username": "t3590"},
            dependencies,
        )

    assert error.value.status_code == 404
    assert state["events"] == []


def test_delete_occurrence_attachment_reports_pending_storage_cleanup():
    dependencies, state = make_dependencies(
        rows=[{"sequence": 21, "displayName": "Manual"}]
    )
    state["cleanup_results"]["storage/old.pdf"] = False

    result = delete_occurrence_attachment(
        1034, 21, "OPS", {"username": "t3590"}, dependencies
    )

    assert result == {"deleted": True, "storageCleanupPending": True}
    assert state["events"][0][1]["action"] == "occurrence_attachment_deleted"


def test_delete_occurrence_attachment_fails_if_oracle_keeps_the_row():
    dependencies, _state = make_dependencies(
        rows=[{"sequence": 21, "displayName": "Manual"}], remove_on_delete=False
    )

    with pytest.raises(HTTPException) as error:
        delete_occurrence_attachment(
            1034, 21, "OPS", {"username": "t3590"}, dependencies
        )

    assert error.value.status_code == 502
