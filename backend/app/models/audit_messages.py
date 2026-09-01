from datetime import datetime


messages_by_audit = {}


def get_audit_messages(audit_number: int) -> list[dict]:
    return messages_by_audit.setdefault(audit_number, [])


def add_audit_message(audit_number: int, text: str, author: str) -> dict:
    messages = get_audit_messages(audit_number)
    message = {
        "id": len(messages) + 1,
        "author": author.strip() or "Dr. Auditor Teste",
        "sentAt": datetime.now().strftime("%d/%m/%Y %H:%M"),
        "text": text.strip(),
    }
    messages.insert(0, message)
    return message
