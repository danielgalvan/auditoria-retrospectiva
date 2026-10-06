from datetime import datetime

from app.services.audit_attachments_data import (
    get_attachment_file_name,
    get_audit_attachment_path,
    get_audit_attachments,
)


class FakeResultCursor:
    def __init__(self, rows):
        self.rows = rows
        self.closed = False

    def fetchall(self):
        return self.rows

    def fetchone(self):
        return self.rows[0] if self.rows else None

    def close(self):
        self.closed = True


class FakeVar:
    def __init__(self, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, rows):
        self.result = FakeResultCursor(rows)
        self.closed = False
        self.calls = []

    def var(self, _type):
        return FakeVar(self.result)

    def callproc(self, name, args):
        self.calls.append((name, args))

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, rows):
        self.fake_cursor = FakeCursor(rows)

    def cursor(self):
        return self.fake_cursor


def test_get_attachment_file_name_supports_storage_query_names_and_fallbacks():
    assert get_attachment_file_name(
        "tasy-storage://bucket/key/arquivo%20final.pdf?Plano%20de%20execucao.pdf"
    ) == "Plano de execucao.pdf"
    assert get_attachment_file_name(
        "tasy-storage://bucket/arquivo.pdf?fileName=Nome%20customizado.pdf"
    ) == "Nome customizado.pdf"
    assert get_attachment_file_name("tasy-storage://bucket/pasta/arquivo.png") == "arquivo.png"
    assert get_attachment_file_name("tasy-storage://bucket/path/") == "Anexo sem nome"
    assert len(get_attachment_file_name("tasy-storage://bucket/" + "a" * 300)) == 255


def test_get_audit_attachments_maps_rows_and_closes_cursors():
    connection = FakeConnection(
        [
            (42, datetime(2026, 10, 5), "tasy-storage://bucket/a.png?imagem.png"),
            (43, None, None),
        ]
    )

    result = get_audit_attachments(connection, 9885)

    assert result == [
        {"sequence": 42, "fileName": "imagem.png", "hasFile": True, "attachedAt": "05/10/2026"},
        {"sequence": 43, "fileName": "Arquivo sem vínculo", "hasFile": False, "attachedAt": ""},
    ]
    cursor = connection.fake_cursor
    assert cursor.calls[0][0] == "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_ANEXOS_ANALISE"
    assert cursor.calls[0][1][:2] == [9885, None]
    assert cursor.closed and cursor.result.closed


def test_get_audit_attachment_path_returns_path_or_none_and_closes_cursors():
    connection = FakeConnection([(44, None, "tasy-storage://bucket/a.pdf?a.pdf")])

    assert get_audit_attachment_path(connection, 9885, 44) == "tasy-storage://bucket/a.pdf?a.pdf"
    assert connection.fake_cursor.calls[0][1][:2] == [9885, 44]
    assert connection.fake_cursor.closed and connection.fake_cursor.result.closed

    missing = FakeConnection([])
    assert get_audit_attachment_path(missing, 9885, 45) is None
    assert missing.fake_cursor.closed and missing.fake_cursor.result.closed
