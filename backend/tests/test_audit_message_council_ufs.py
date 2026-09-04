from app.services.audit_message_council_ufs import get_audit_message_council_ufs


class FakeCursor:
    def __init__(self):
        self.sql = None

    def execute(self, sql):
        self.sql = sql

    def fetchall(self):
        return [("PR", "Paraná")]

    def close(self):
        pass


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()

    def cursor(self):
        return self.cursor_instance


def test_get_audit_message_council_ufs_reads_domain_50():
    connection = FakeConnection()

    result = get_audit_message_council_ufs(connection)

    assert "cd_dominio = 50" in connection.cursor_instance.sql
    assert "obter_se_apresenta_dominio(50, vl_dominio) = 'S'" in connection.cursor_instance.sql
    assert result == [{"value": "PR", "label": "Paraná"}]
