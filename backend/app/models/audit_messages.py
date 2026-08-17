from datetime import datetime
import random


messages_by_audit = {}
message_templates = [
    ("João Martins", "Conta em análise. Verificar documentação do prestador."),
    ("Marina Costa", "Solicitei informação complementar. Aguardando retorno."),
    ("Ricardo Alves", "Divergência identificada na quantidade cobrada."),
]


def get_audit_messages(audit_number: int) -> list[dict]:
    if audit_number not in messages_by_audit:
        generator = random.Random(audit_number)
        count = generator.randint(1, 3)
        messages_by_audit[audit_number] = [
            {
                "id": index + 1,
                "author": author,
                "sentAt": f"{10 - index:02d}/04/2025 {14 - index:02d}:{32 - index * 7:02d}",
                "text": text,
            }
            for index, (author, text) in enumerate(message_templates[:count])
        ]
    return messages_by_audit[audit_number]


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
