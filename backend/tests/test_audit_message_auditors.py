from app.services.audit_message_auditors import search_audit_message_auditors


class FakeCursor:
    def __init__(self):
        self.executed = None
        self.closed = False

    def execute(self, sql, parameters):
        self.executed = (sql, parameters)

    def fetchall(self):
        return [(1, "José da Silva", "12345", "PR")]

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()

    def cursor(self):
        return self.cursor_instance


def test_search_audit_message_auditors_searches_by_name_or_person_code():
    connection = FakeConnection()

    result = search_audit_message_auditors(connection, " José ")

    sql, parameters = connection.cursor_instance.executed
    assert "TO_CHAR(a.cd_pessoa_fisica) = :term" in sql
    assert "obter_nome_pf(a.cd_pessoa_fisica)" in sql
    assert "obter_dados_medico(a.cd_pessoa_fisica, 'CRM')" in sql
    assert "obter_dados_medico(a.cd_pessoa_fisica, 'UFCRM')" in sql
    assert parameters == {"term": "José"}
    assert result == [{
        "value": "1",
        "label": "José da Silva",
        "councilNumber": "12345",
        "councilUf": "PR",
    }]
    assert connection.cursor_instance.closed is True
