from app.models.audit_messages import add_audit_message, get_audit_messages, messages_by_audit


def test_messages_start_empty_and_keep_only_messages_sent_in_the_application():
    audit_number = 999999
    messages_by_audit.pop(audit_number, None)

    assert get_audit_messages(audit_number) == []

    message = add_audit_message(audit_number, "Mensagem registrada pelo auditor.", "Daniel")

    assert message["author"] == "Daniel"
    assert message["text"] == "Mensagem registrada pelo auditor."
    assert get_audit_messages(audit_number) == [message]
