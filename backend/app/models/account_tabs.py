import random
from datetime import datetime, timedelta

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

    port_options = ["—", "3C", "4B", "5A", "6C", "8B"]
    admission_types = ["Clínica", "Cirúrgica", "Obstétrica", "Pediátrica", "Psiquiátrica"]

    def item(
        category: str,
        description: str,
        urgency: str | None = None,
        admission_type: str | None = None,
    ) -> dict:
        unit_value = amount(20, 900)
        quantity = generator.randint(1, 10)
        total = round(unit_value * quantity, 2)
        day = generator.randint(1, 28)
        hour = generator.randint(6, 22)
        minute = generator.choice([0, 10, 15, 20, 30, 40, 45, 50])
        start_at = datetime(2025, 4, day, hour, minute)
        duration_minutes = generator.choice([15, 60, 180])
        end_at = start_at + timedelta(minutes=duration_minutes)
        return {
            "guideNumber": generator.choice(guide_numbers),
            "category": category,
            "date": start_at.strftime("%d/%m/%Y"),
            "startTime": start_at.strftime("%H:%M"),
            "endTime": end_at.strftime("%H:%M"),
            "startDateTime": start_at.strftime("%d/%m/%Y %H:%M"),
            "endDateTime": end_at.strftime("%d/%m/%Y %H:%M"),
            "table": "TUSS",
            "code": str(generator.randint(1000000, 9999999)),
            "description": description,
            "port": generator.choice(port_options),
            "urgency": urgency or generator.choice(["Sim", "Não"]),
            "admissionType": admission_type or generator.choice(admission_types),
            "network": generator.choice(["Própria", "Credenciada"]),
            "unitValue": unit_value,
            "authorizedQuantity": quantity,
            "billedQuantity": quantity,
            "contractedQuantity": quantity,
            "totalValue": total,
            "discountValue": 0,
            "finalQuantity": quantity,
            "finalValue": total,
        }

    procedures = [
        item("procedures", "Raio-X de tórax PA e perfil", "Não", "Clínica"),
        item("procedures", "Hemograma completo", "Não", "Pediátrica"),
        item("procedures", "Drenagem cirúrgica de abscesso", "Sim", "Cirúrgica"),
        item("procedures", "Ultrassonografia abdominal total", "Não", "Obstétrica"),
        item("procedures", "Laparotomia exploradora", "Sim", "Cirúrgica"),
    ]
    materials = [
        item("materials", "Cateter venoso central de duplo lúmen"),
        item("materials", "Conjunto para infusão intravenosa"),
        item("materials", "Seringa descartável estéril 10 ml"),
        item("materials", "Curativo estéril com cobertura absorvente"),
    ]
    medications = [
        item("medications", "Dipirona sódica 500 mg injetável"),
        item("medications", "Cefalotina 1 g frasco-ampola"),
        item("medications", "Omeprazol 40 mg injetável"),
        item("medications", "Morfina 10 mg/ml ampola"),
    ]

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
