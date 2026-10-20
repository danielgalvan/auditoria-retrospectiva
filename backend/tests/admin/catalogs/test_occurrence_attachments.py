from datetime import datetime

from app.services.admin.catalogs import occurrence_attachments as service


class FakeCursor:
    def __init__(self, rows=(), one=None):
        self.rows = rows
        self.one = one
        self.calls = []
        self.result_cursors = []
        self.closed = False

    def var(self, _type):
        return FakeVariable()

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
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

    def cursor(self):
        return self.fake_cursor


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
    assert cursor.calls[0][0] == (
        "INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_ANEXOS"
    )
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
