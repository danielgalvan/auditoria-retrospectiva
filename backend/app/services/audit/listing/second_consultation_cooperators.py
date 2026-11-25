"""Cooperados executantes das contas selecionadas na segunda consulta."""

import json
from hashlib import sha256
from typing import Any


def enrich_account_cooperators(connection: Any, audits: list[dict[str, Any]]) -> None:
    """Associa cada conta selecionada ao cooperado identificado no Tasy."""
    account_numbers = sorted({
        int(number)
        for audit in audits
        for guide in audit.get("selectedGuides", [])
        for number in guide.get("accountNumbers", [])
    })
    if not account_numbers:
        return

    identities: dict[str, dict[str, dict[str, str]]] = {}
    beneficiaries: dict[str, str] = {}
    cursor = connection.cursor()
    try:
        for offset in range(0, len(account_numbers), 500):
            cursor.execute(
                """
                SELECT DISTINCT conta.nr_sequencia,
                       CASE WHEN cooperado.nr_sequencia IS NOT NULL THEN
                           SUBSTR(pls_obter_dados_cooperado(cooperado.nr_sequencia, 'N'), 1, 255)
                       END,
                       CASE
                           WHEN prestador_exec.cd_pessoa_fisica IS NOT NULL
                            AND cooperado.cd_pessoa_fisica = prestador_exec.cd_pessoa_fisica
                           THEN 'F:' || cooperado.cd_pessoa_fisica
                           WHEN prestador_exec.cd_cgc IS NOT NULL
                            AND cooperado.cd_cgc = prestador_exec.cd_cgc
                           THEN 'J:' || cooperado.cd_cgc
                       END,
                       CASE WHEN conta.nr_seq_segurado IS NOT NULL THEN
                           SUBSTR(pls_obter_dados_segurado(conta.nr_seq_segurado, 'N'), 1, 255)
                       END
                  FROM pls_conta conta
                  LEFT JOIN pls_prestador prestador_exec
                    ON prestador_exec.nr_sequencia = conta.nr_seq_prestador_exec
                  LEFT JOIN pls_cooperado cooperado
                    ON ((prestador_exec.cd_pessoa_fisica IS NOT NULL
                         AND cooperado.cd_pessoa_fisica = prestador_exec.cd_pessoa_fisica)
                        OR (prestador_exec.cd_cgc IS NOT NULL
                            AND cooperado.cd_cgc = prestador_exec.cd_cgc))
                 WHERE conta.nr_sequencia IN (
                       SELECT nr FROM JSON_TABLE(:account_ids, '$[*]' COLUMNS (nr NUMBER PATH '$'))
                 )
                """,
                {"account_ids": json.dumps(account_numbers[offset:offset + 500])},
            )
            for account_number, name, identity, beneficiary in cursor.fetchall():
                beneficiaries[str(account_number)] = str(beneficiary or "").strip()
                if identity is None:
                    continue
                names = identities.setdefault(str(account_number), {}).setdefault(str(identity), {})
                normalized_name = str(name or "").strip()
                if normalized_name:
                    names.setdefault(normalized_name.casefold(), normalized_name)
    finally:
        cursor.close()

    for audit in audits:
        accounts = []
        account_ids = dict.fromkeys(
            str(number)
            for guide in audit.get("selectedGuides", [])
            for number in guide.get("accountNumbers", [])
        )
        for account_number in account_ids:
            matches = identities.get(account_number, {})
            status = "not_found"
            identity = None
            name = ""
            if len(matches) > 1 or any(len(names) > 1 for names in matches.values()):
                status = "ambiguous"
            elif matches:
                identity, names = next(iter(matches.items()))
                if names:
                    name = next(iter(names.values()))
                    status = "identified"
                    identity = sha256(identity.encode("utf-8")).hexdigest()
                else:
                    identity = None
            accounts.append({"accountNumber": account_number, "cooperatorStatus": status,
                             "cooperatorKey": identity, "cooperatorName": name,
                             "beneficiaryName": beneficiaries.get(account_number, "")})
        audit["accountCooperators"] = accounts
