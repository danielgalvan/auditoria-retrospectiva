import random

# Consulta futura para os dados agrupados das abas da conta:
# SELECT
#     guia.numero_guia,
#     guia.tipo_guia,
#     item.codigo,
#     item.descricao,
#     item.valor_total,
#     item.valor_glosa,
#     item.quantidade_cobrada
# FROM guia
# JOIN guia_item item ON item.guia_id = guia.id
# WHERE guia.auditoria_id = :audit_number;

TAB_KEYS = [
    "general", "guides", "procedures", "packages", "dailies", "fees",
    "materials", "medications", "opme", "gases", "hemotherapy",
    "honoraria", "discountedItems", "advanceAudit",
]


def build_account_tabs(audit_number: int) -> dict:
    """Retorna dados de exemplo, estáveis e distintos para cada conta."""
    generator = random.Random(audit_number)
    guide_base = 80000 + ((audit_number * 37) % 18000)
    guide_numbers = [str(guide_base + offset) for offset in range(generator.randint(1, 3))]

    def amount(minimum: int, maximum: int) -> float:
        return round(generator.uniform(minimum, maximum), 2)

    def item(category: str, description: str) -> dict:
        unit_value = amount(20, 900)
        quantity = generator.randint(1, 10)
        total = round(unit_value * quantity, 2)
        discount = round(total * generator.choice([0, 0, 0.1, 0.2]), 2)
        return {
            "guideNumber": generator.choice(guide_numbers),
            "category": category,
            "date": f"{generator.randint(1, 28):02d}/04",
            "code": str(generator.randint(1000000, 9999999)),
            "description": description,
            "unitValue": unit_value,
            "authorizedQuantity": quantity,
            "billedQuantity": quantity,
            "contractedQuantity": quantity,
            "totalValue": total,
            "discountValue": discount,
            "finalQuantity": quantity,
            "finalValue": round(total - discount, 2),
        }

    procedures = [item("procedures", "Procedimento ambulatorial"), item("procedures", "Procedimento cirúrgico")]
    materials = [item("materials", "Material hospitalar"), item("materials", "Dispositivo médico")]
    medications = [item("medications", "Medicamento injetável"), item("medications", "Medicamento de uso hospitalar")]

    return {
        "accountNumber": audit_number,
        "tabs": {
            "general": {"items": procedures + materials + medications},
            "guides": {
                "guides": [
                    {"number": number, "status": generator.choice(["Pendente", "Auditada"])}
                    for number in guide_numbers
                ],
                "items": procedures,
            },
            "procedures": {"items": procedures},
            "packages": {"items": [item("packages", "Pacote assistencial")]},
            "dailies": {"items": [item("dailies", "Diária hospitalar")]},
            "fees": {"items": [item("fees", "Taxa hospitalar")]},
            "materials": {"items": materials},
            "medications": {"items": medications},
            "opme": {"items": [item("opme", "Órtese, prótese ou material especial")]},
            "gases": {"items": [item("gases", "Gás medicinal")]},
            "hemotherapy": {"items": [item("hemotherapy", "Procedimento hemoterápico")]},
            "honoraria": {"items": [item("honoraria", "Honorário médico")]},
            "discountedItems": {"items": [item("discountedItems", "Item com glosa")]},
            "advanceAudit": {"items": [item("advanceAudit", "Item de auditoria antecipada")]},
        },
    }
