"""Consulta do lote de faturamento vinculado à análise."""

from typing import Any

import oracledb

from app.services.audit.listing.audit_list_formatting import format_audit_date


def format_phone(country_code: Any, area_code: Any, number: Any) -> str:
    """Formata o telefone cadastrado na pessoa jurídica."""
    digits = "".join(
        character for character in str(number or "") if character.isdigit()
    )
    area_digits = "".join(
        character for character in str(area_code or "") if character.isdigit()
    )
    country_digits = "".join(
        character for character in str(country_code or "") if character.isdigit()
    )

    if not digits:
        return ""

    if area_digits and digits.startswith(area_digits):
        digits = digits[len(area_digits) :]

    if len(digits) in (8, 9):
        digits = f"{digits[:-4]}-{digits[-4:]}"

    parts = []
    if country_digits:
        parts.append(f"+{country_digits}")
    if area_digits:
        parts.append(f"({area_digits})")
    parts.append(digits)
    return " ".join(parts)


def get_billing_batch_data(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int
) -> dict[str, Any] | None:
    """Obtém o número técnico do lote/protocolo diretamente do Oracle."""
    cursor = connection.cursor()
    result_cursor = None

    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_LOTE_FATURAMENTO",
            [nr_seq_analise, nr_id_transacao, result],
        )
        result_cursor = result.getvalue()
        row = result_cursor.fetchone()

        if row is None:
            return None

        data = {
            "batchNumber": str(row[0]) if row[0] is not None else "",
            "protocol": str(row[1]) if row[1] is not None else "",
            "providerGuideNumber": str(row[2]) if row[2] is not None else "",
            "providerBatchNumber": str(row[3]) if row[3] is not None else "",
            "guideNumber": str(row[4]) if row[4] is not None else "",
            "provider": str(row[5] or "").strip(),
            "invoice": str(row[6]) if row[6] is not None else "",
            "billingDate": format_audit_date(row[7], ""),
            "billingStartDate": format_audit_date(row[8], ""),
            "billingEndDate": format_audit_date(row[9], ""),
            "registrationUser": str(row[11] or row[10] or "").strip(),
            "phone": format_phone(row[13], row[14], row[15]),
            "email": str(row[16] or "").strip(),
        }
        data["accountCooperators"] = _get_account_cooperators(connection, nr_seq_analise)
        return data
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def _get_account_cooperators(connection: Any, nr_seq_analise: int) -> list[dict[str, Any]]:
    """Identifica os cooperados pelo executante de cada conta da análise."""
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT DISTINCT conta.nr_sequencia, conta.cd_guia, cooperado.nr_sequencia,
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
                   END
              FROM pls_conta conta
              LEFT JOIN pls_prestador prestador_exec
                ON prestador_exec.nr_sequencia = conta.nr_seq_prestador_exec
              LEFT JOIN pls_cooperado cooperado
                ON ((prestador_exec.cd_pessoa_fisica IS NOT NULL
                     AND cooperado.cd_pessoa_fisica = prestador_exec.cd_pessoa_fisica)
                    OR (prestador_exec.cd_cgc IS NOT NULL
                        AND cooperado.cd_cgc = prestador_exec.cd_cgc))
             WHERE conta.nr_seq_analise = :nr_seq_analise
             ORDER BY conta.nr_sequencia, 4, cooperado.nr_sequencia
            """,
            {"nr_seq_analise": nr_seq_analise},
        )
        accounts = {}
        identities = {}
        for account_number, guide_number, _sequence, name, identity in cursor.fetchall():
            account = accounts.setdefault(
                account_number,
                {
                    "accountNumber": str(account_number),
                    "guideNumber": str(guide_number).strip() if guide_number is not None else "",
                    "cooperators": [],
                    "cooperatorStatus": "not_found",
                },
            )
            normalized_name = str(name or "").strip()
            if identity is None:
                continue
            account_identities = identities.setdefault(account_number, {})
            names = account_identities.setdefault(str(identity), {})
            if normalized_name:
                names.setdefault(normalized_name.casefold(), normalized_name)
        for account_number, account in accounts.items():
            matched = identities.get(account_number, {})
            if len(matched) > 1 or any(len(names) > 1 for names in matched.values()):
                account["cooperatorStatus"] = "ambiguous"
            elif matched:
                names = next(iter(matched.values()))
                if names:
                    account["cooperators"] = list(names.values())
                    account["cooperatorStatus"] = "identified"
        return list(accounts.values())
    finally:
        cursor.close()
