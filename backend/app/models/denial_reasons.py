denial_reasons = [
    {
        "nr_sequencia": 1,
        "nr_seq_motivo_tasy": 101,
        "ds_motivo": "Glosa total",
        "ie_ativo": "1",
    },
    {
        "nr_sequencia": 2,
        "nr_seq_motivo_tasy": 102,
        "ds_motivo": "Conta indevida",
        "ie_ativo": "1",
    },
    {
        "nr_sequencia": 3,
        "nr_seq_motivo_tasy": 103,
        "ds_motivo": "Procedimento não coberto",
        "ie_ativo": "1",
    },
    {
        "nr_sequencia": 4,
        "nr_seq_motivo_tasy": 104,
        "ds_motivo": "Quantidade excedente",
        "ie_ativo": "0",
    },
]

# Simulação do retorno da consulta ao TASY. A consulta real utilizará
# nr_seq_motivo_tasy para inserir registros novos e sincronizar o status.
tasy_denial_reasons = [
    {"nr_seq_motivo_tasy": 101, "ie_ativo": "1"},
    {"nr_seq_motivo_tasy": 102, "ie_ativo": "0"},
    {"nr_seq_motivo_tasy": 103, "ie_ativo": "1"},
    {"nr_seq_motivo_tasy": 104, "ie_ativo": "1"},
    {"nr_seq_motivo_tasy": 105, "ie_ativo": "1"},
    {"nr_seq_motivo_tasy": 106, "ie_ativo": "1"},
]


def sync_tasy_denial_reasons() -> list[dict]:
    existing_by_tasy = {
        item["nr_seq_motivo_tasy"]: item
        for item in denial_reasons
    }
    next_sequence = max(item["nr_sequencia"] for item in denial_reasons) + 1

    for tasy_reason in tasy_denial_reasons:
        existing = existing_by_tasy.get(tasy_reason["nr_seq_motivo_tasy"])

        if existing:
            existing["ie_ativo"] = tasy_reason["ie_ativo"]
            continue

        denial_reasons.append(
            {
                "nr_sequencia": next_sequence,
                "nr_seq_motivo_tasy": tasy_reason["nr_seq_motivo_tasy"],
                "ds_motivo": "",
                "ie_ativo": tasy_reason["ie_ativo"],
            }
        )
        next_sequence += 1

    return denial_reasons


def update_denial_reason(nr_sequencia: int, data: dict) -> dict | None:
    reason = next(
        (item for item in denial_reasons if item["nr_sequencia"] == nr_sequencia),
        None,
    )

    if reason is None:
        return None

    reason.update(data)
    return reason
