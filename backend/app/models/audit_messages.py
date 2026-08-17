from datetime import datetime


messages_by_audit = {
    1001: [
        {"id": 1, "author": "João Martins", "sentAt": "10/04/2025 14:32", "text": "Conta encerrada. Glosa de honorário aplicada conforme divergência de via de acesso."},
        {"id": 2, "author": "Marina Costa", "sentAt": "09/04/2025 11:05", "text": "Solicitei nota fiscal da OPM ao prestador. Aguardando retorno."},
        {"id": 3, "author": "Ricardo Alves", "sentAt": "08/04/2025 16:48", "text": "Quantidade de drenagem de abscesso diverge da autorização. Verificar antes de pagar."},
    ],
}


def get_audit_messages(audit_number: int) -> list[dict]:
    return messages_by_audit.setdefault(audit_number, [])


def add_audit_message(audit_number: int, text: str) -> dict:
    messages = get_audit_messages(audit_number)
    message = {
        "id": len(messages) + 1,
        "author": "Auditor atual",
        "sentAt": datetime.now().strftime("%d/%m/%Y %H:%M"),
        "text": text.strip(),
    }
    messages.insert(0, message)
    return message
