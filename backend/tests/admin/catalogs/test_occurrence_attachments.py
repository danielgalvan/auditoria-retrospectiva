from datetime import datetime

import pytest

from app.services.admin.catalogs import occurrence_attachments as service


class FakeCursor:
    def __init__(self, rows=(), one=None):
        self.rows = rows
        self.one = one
        self.calls = []
        self.result_cursors = []
        self.closed = False

    def var(self, _type, **_kwargs):
        return FakeVariable()

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        if name.endswith("SALVAR_ANEXO"):
            parameters[-1].setvalue(0, 88)
            return
        if name.endswith("ATUALIZAR_ANEXO"):
            parameters[-1].setvalue(0, "tasy-storage://bucket/old.pdf?old.pdf")
            return
        if name.endswith("EXCLUIR_ANEXO"):
            parameters[-1].setvalue(0, "tasy-storage://bucket/removed.pdf?removed.pdf")
            return
        rows = (
            self.rows
            if name.endswith("OBTER_ANEXOS")
            else ([self.one] if self.one else [])
        )
        result = FakeResultCursor(rows)
        self.result_cursors.append(result)
        parameters[-1].setvalue(0, result)

    def close(self):
        self.closed = True


class FakeVariable:
    def setvalue(self, _position, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeResultCursor:
    def __init__(self, rows):
        self.rows = list(rows)
        self.closed = False

    def fetchall(self):
        return self.rows

    def fetchone(self):
        return self.rows[0] if self.rows else None

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor
        self.commits = 0
        self.rollbacks = 0

    def cursor(self):
        return self.fake_cursor

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1


def test_get_occurrence_attachments_maps_metadata_without_exposing_storage_path():
    cursor = FakeCursor(
        [
            (
                51,
                "protocolo.pdf",
                "tasy-storage://bucket/file?protocolo.pdf",
                datetime(2026, 10, 19, 10, 30),
                "t3076",
            )
        ]
    )

    result = service.get_occurrence_attachments(FakeConnection(cursor), 119)

    assert result == [
        {
            "sequence": 51,
            "fileName": "protocolo.pdf",
            "displayName": "protocolo.pdf",
            "hasFile": True,
            "mediaType": "application/pdf",
            "uploadedBy": "t3076",
            "attachedAt": "2026-10-19T10:30:00",
        }
    ]
    assert cursor.calls[0][0] == ("INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_ANEXOS")
    assert cursor.calls[0][1][0] == 119
    assert cursor.result_cursors[0].closed
    assert cursor.closed


def test_occurrence_attachment_keeps_tasy_name_and_detects_storage_file_type():
    cursor = FakeCursor(
        [
            (
                52,
                "Teste 1",
                "tasy-storage://bucket/id?Screenshot_1.png",
                datetime(2026, 10, 1, 0, 0),
                "t3590",
            )
        ]
    )

    result = service.get_occurrence_attachments(FakeConnection(cursor), 764)

    assert result[0]["displayName"] == "Teste 1"
    assert result[0]["fileName"] == "Screenshot_1.png"
    assert result[0]["mediaType"] == "image/png"
    assert result[0]["hasFile"] is True


def test_get_occurrence_attachments_handles_missing_timestamp():
    cursor = FakeCursor(
        [
            (
                51,
                "manual.pdf",
                "tasy-storage://bucket/file?manual.pdf",
                None,
                "t3076",
            )
        ]
    )

    result = service.get_occurrence_attachments(FakeConnection(cursor), 119)

    assert result[0]["attachedAt"] is None


def test_get_occurrence_attachment_path_requires_matching_occurrence_and_sequence():
    cursor = FakeCursor(one=("tasy-storage://bucket/file?protocolo.pdf",))

    result = service.get_occurrence_attachment_path(FakeConnection(cursor), 119, 51)

    assert result == "tasy-storage://bucket/file?protocolo.pdf"
    assert cursor.calls[0][0] == (
        "INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_CAMINHO_ANEXO"
    )
    assert cursor.calls[0][1][:2] == [119, 51]
    assert cursor.result_cursors[0].closed
    assert cursor.closed


def test_save_occurrence_attachment_persists_through_oracle_package():
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    result = service.save_occurrence_attachment(
        connection,
        119,
        "Manual de regras",
        datetime(2026, 10, 19),
        "tasy-storage://bucket/manual.pdf?manual.pdf",
        "t3076",
    )

    assert result == 88
    assert cursor.calls[0][0] == "INTERFACE_CADASTRO_OCORRENCIA_PCK.SALVAR_ANEXO"
    assert cursor.calls[0][1][0:5] == [
        119,
        "Manual de regras",
        datetime(2026, 10, 19),
        "tasy-storage://bucket/manual.pdf?manual.pdf",
        "t3076",
    ]
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert cursor.closed


def test_update_occurrence_attachment_returns_old_storage_path_from_oracle():
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    old_path = service.update_occurrence_attachment(
        connection,
        119,
        51,
        "Manual atualizado",
        datetime(2026, 10, 20),
        None,
        "t3076",
    )

    assert old_path == "tasy-storage://bucket/old.pdf?old.pdf"
    assert cursor.calls[0][0] == "INTERFACE_CADASTRO_OCORRENCIA_PCK.ATUALIZAR_ANEXO"
    assert cursor.calls[0][1][:6] == [
        119,
        51,
        "Manual atualizado",
        datetime(2026, 10, 20),
        None,
        "t3076",
    ]
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert cursor.closed


def test_delete_occurrence_attachment_returns_storage_path_from_oracle():
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    path = service.delete_occurrence_attachment(connection, 119, 51, "t3076")

    assert path == "tasy-storage://bucket/removed.pdf?removed.pdf"
    assert cursor.calls[0][0] == "INTERFACE_CADASTRO_OCORRENCIA_PCK.EXCLUIR_ANEXO"
    assert cursor.calls[0][1][:3] == [119, 51, "t3076"]
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert cursor.closed


def test_write_error_explains_when_tasy_storage_path_exceeds_column_limit():
    with pytest.raises(ValueError, match="255 caracteres"):
        service._raise_attachment_write_error(Exception("ORA-20407: path too long"))
