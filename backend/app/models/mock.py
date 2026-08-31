import random


# Recorte anonimizado de PLS_ANALISE_CONTA_TEMP (NR_ID_TRANSACAO = 2183).
# Os identificadores técnicos foram preservados; dados pessoais foram substituídos.
AUDIT_SNAPSHOT = [
    (9145, 671, 886, "207", None, "Guia de SP/SADT", "20/08/2026", "25/08/2026", "Aguardando auditoria"),
    (9139, 658, 873, "204", None, "Guia de consulta", "20/08/2026", "25/08/2026", "Atendimento encerrado"),
    (9136, 657, 872, "203", None, "Guia de consulta", "20/08/2026", "25/08/2026", "Atendimento encerrado"),
    (8329, 654, 869, "201", None, "Guia de consulta", "20/08/2026", "25/08/2026", "Atendimento encerrado"),
    (8326, 540, 713, "71347134", None, "Guia de resumo de internação", "20/08/2026", None, "Atendimento encerrado"),
    (8325, 649, 862, "13059766", 115, "Guia de SP/SADT", "20/08/2026", "16/09/2026", "Em auditoria"),
    (8324, 637, 849, "563", None, "Guia de SP/SADT", "20/08/2026", None, "Atendimento encerrado"),
    (8323, 648, 861, "192", None, "Guia de SP/SADT", "20/08/2026", None, "Atendimento encerrado"),
    (8322, 648, 861, "192", None, "Guia de SP/SADT", "20/08/2026", "25/08/2026", "Atendimento encerrado"),
    (8321, 647, 858, "181", 151, "Guia de honorário individual", "20/08/2026", "25/08/2026", "Em auditoria"),
    (8320, 646, 859, "180", 88, "Guia de SP/SADT", "20/08/2026", "25/08/2026", "Em auditoria"),
    (8319, 645, 856, "856856", 128, "Guia de SP/SADT", "20/08/2026", "25/08/2026", "Em auditoria"),
    (8318, 643, 847, "179", 151, "Guia de SP/SADT", "19/08/2026", None, "Em auditoria"),
    (8317, 637, 849, "563", None, "Guia de SP/SADT", "19/08/2026", "09/09/2026", "Atendimento encerrado"),
    (8316, 635, 847, "179", None, "Guia de SP/SADT", "19/08/2026", "24/08/2026", "Atendimento encerrado"),
    (7705, 629, 840, "13059766", 115, "Guia de SP/SADT", "19/08/2026", "16/09/2026", "Em auditoria"),
    (7704, 621, 830, "123456", 151, "Guia de SP/SADT", "19/08/2026", "24/08/2026", "Em auditoria"),
    (7702, 620, 829, "511890661", 56, "Guia de SP/SADT", "19/08/2026", "26/08/2026", "Em auditoria"),
    (7703, 620, 829, "512127820", 56, "Guia de SP/SADT", "19/08/2026", "26/08/2026", "Em auditoria"),
    (7701, 618, 826, "123456", None, "Guia de SP/SADT", "19/08/2026", "24/08/2026", "Atendimento encerrado"),
    (7700, 617, 825, "1348312906", 115, "Guia de honorário individual", "19/08/2026", "11/09/2026", "Em auditoria"),
    (7699, 616, 824, "123456", None, "Guia de SP/SADT", "19/08/2026", "24/08/2026", "Atendimento encerrado"),
    (7698, 615, 823, "123456", None, "Guia de SP/SADT", "19/08/2026", "24/08/2026", "Atendimento encerrado"),
    (7697, 613, 821, "161", 113, "Guia de resumo de internação", "19/08/2026", "23/08/2026", "Aguardando auditoria"),
    (7695, 611, 819, "11", 61, "Guia de resumo de internação", "18/08/2026", "23/08/2026", "Aguardando auditoria"),
    (7694, 610, 818, "11", 61, "Guia de resumo de internação", "18/08/2026", "23/08/2026", "Aguardando auditoria"),
    (7693, 605, 810, "13483906", 56, "Guia de resumo de internação", "18/08/2026", "11/09/2026", "Em auditoria"),
    (7692, 606, 812, "7559694", None, "Guia de consulta", "18/08/2026", "16/09/2026", "Liberado para fechamento"),
    (7070, 604, 809, "16379955", 118, "Guia de SP/SADT", "18/08/2026", "28/08/2026", "Em auditoria"),
    (7069, 583, 797, "8002800000003701206", None, "Guia de SP/SADT", "18/08/2026", None, "Atendimento encerrado"),
]

# Campos do beneficiário disponíveis na tabela temporária no momento da atualização:
# NM_SEGURADO e NR_SEQ_SEGURADO.
BENEFICIARY_DATA_BY_ANALYSIS = {
    9145: ("Gabriella Pimpão Policeni da Silva", 140208),
    9139: ("Nicole Alves de Anhaia", 1586565),
    9136: ("Vanessa Antunes Pereira", 955048),
    8329: ("Vanessa Antunes Pereira", 955048),
    8326: ("Glaucia Liberato Francisco", 1586566),
    8325: ("Regina Maria Cordeiro Bernardes", 123680),
    8324: ("Edna Maria Ramos", 1013568),
    8323: ("Nicole Alves de Anhaia", 1586565),
    8322: ("Nicole Alves de Anhaia", 1586565),
    8320: ("Suzana Gomes Barbosa", 947634),
    8319: ("Margarida Ederli Klabono", 1586532),
    8318: ("Priscilla Schunemann de Lima", 1315592),
    8317: ("Edna Maria Ramos", 1013568),
    8316: ("Priscilla Schunemann de Lima", 1315592),
    7705: ("Regina Maria Cordeiro Bernardes", 123680),
    7704: ("Rita de Cassia Magalhaes", 63740),
    7703: ("Clara Maria Bogoni", 1281794),
    7702: ("Naiara Michele dos Santos", 1167949),
    7701: ("Monique de Lazari Betenheuser", 1104843),
    7700: ("Eliza Marcia dos Santos", 1270576),
    7699: ("Gabriella Pimpão Policeni da Silva", 140208),
    7698: ("Leticia Caroline Kaspchak de Sa", 18839),
    7697: ("Maria Jose Ribeiro Jorge Saragioto", 976521),
}


def _build_snapshot_audit(row: tuple, index: int) -> dict:
    nr_sequencia, lote, protocolo, guia, grupo, tipo, dt_analise, dt_prazo, situacao = row
    beneficiary, nr_seq_segurado = BENEFICIARY_DATA_BY_ANALYSIS.get(
        nr_sequencia,
        ("—", "—"),
    )
    return {
        "nrSeqAnalise": nr_sequencia,
        "responsible": f"Usuário anonimizado {(index % 5) + 1}",
        "batch": str(lote),
        "protocol": str(protocolo),
        "operatorGuide": guia,
        "type": tipo,
        "group": str(grupo) if grupo is not None else "—",
        "provider": f"Prestador anonimizado {(index % 7) + 1}",
        "receivedDate": "—",
        "startDate": dt_analise,
        "endDate": dt_prazo or "—",
        "beneficiary": beneficiary,
        "codBeneficiario": str(nr_seq_segurado),
        "age": 18 + (index % 65),
        "gender": "Feminino" if index % 2 == 0 else "Masculino",
        "status": situacao,
        # Ainda não há de/para validado para prioridade, categoria e valor das guias.
        "priority": "—",
        "category": "—",
    }


audits = [_build_snapshot_audit(row, index) for index, row in enumerate(AUDIT_SNAPSHOT)]

# Referência temporária para as telas que ainda usam dados simulados.
audits.append({
    "nrSeqAnalise": 9183,
    "responsible": "—",
    "batch": "799",
    "protocol": "—",
    "operatorGuide": "—",
    "type": "Guia de SP/SADT",
    "group": "—",
    "provider": "Liga das Senhoras Catolicas de Curitiba",
    "receivedDate": "—",
    "startDate": "26/08/2026",
    "endDate": "31/08/2026",
    "beneficiary": "Margarida Ederli Klabono",
    "codBeneficiario": "1586532",
    "age": 56,
    "gender": "—",
    "status": "Atendimento encerrado",
    "priority": "—",
    "category": "—",
})


CID_CODES = ["A09", "J18.9", "K35.8", "M16.9", "S72.0", "N39.0", "I10", "E11.9"]
PENDING_ISSUE_TEMPLATES = [
    "Código do procedimento não encontrado na tabela vigente",
    "Quantidade glosada excede quantidade autorizada",
    "OPM sem nota fiscal anexada",
    "Divergência entre valor cobrado e valor contratado",
    "Guia sem autorização vinculada",
]

for index, audit in enumerate(audits):
    audit["cid"] = CID_CODES[index % len(CID_CODES)]
    audit["auditedCid"] = None
    issue_count = random.Random(audit["nrSeqAnalise"]).randint(0, 5)
    audit["pendingIssues"] = [
        f"{issue} (guia {audit['nrSeqAnalise']})"
        for issue in PENDING_ISSUE_TEMPLATES[:issue_count]
    ]
