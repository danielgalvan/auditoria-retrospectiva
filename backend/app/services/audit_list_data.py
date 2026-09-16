"""Consulta da listagem de auditorias técnicas."""

from datetime import date, datetime
from decimal import Decimal
from typing import Any


AUDIT_LIST_DATA_SQL = """
    SELECT
        a.nr_sequencia AS nr_seq_analise,
        a.nr_id_transacao,
        a.ds_status,
        CASE
            WHEN a.nr_seq_grupo_auditor IS NOT NULL
            THEN obter_desc_usuario(grupo_conta.nm_auditor_atual)
        END AS responsavel,
        a.nr_seq_lote_protocolo AS lote,
        a.nr_seq_protocolo AS protocolo,
        a.cd_guia AS guia_operadora,
        a.ds_tipo_guia AS tipo,
        CASE
            WHEN UPPER(SUBSTR(obter_valor_dominio(1746, a.ie_tipo_guia), 1, 255)) LIKE '%INTERNA%'
                THEN 'CONTA DE INTERNAÇÃO'
            ELSE 'CONTA AMBULATORIAL'
        END AS tipo_conta,
        a.ds_origem_analise AS origem_analise,
        grupo_conta.nr_seq_grupo AS nr_seq_grupo_auditor,
        grupo_auditor.nm_grupo_auditor AS grupo_responsavel,
        a.nm_prestador_f AS prestador,
        a.nm_segurado AS beneficiario,
        a.nr_seq_segurado AS cod_beneficiario,
        CASE
            WHEN a.ie_origem_analise IN (4, 8) THEN (
                SELECT MAX(prec.dt_apresentacao_lote)
                FROM pls_rec_glosa_conta crec
                JOIN pls_rec_glosa_protocolo prec
                    ON prec.nr_sequencia = crec.nr_seq_protocolo
                WHERE crec.nr_seq_analise = a.nr_sequencia
            )
            ELSE proto.dt_recebimento
        END AS dt_recebimento,
        a.dt_analise AS dt_inicio,
        analise.dt_liberacao_analise AS dt_fim,
        a.ds_vl_apresentado AS vl_apresentado,
        a.vl_acatado AS vl_calculado,
        a.vl_recursado AS vl_glosa,
        a.vl_liberado
    FROM pls_analise_conta_temp a
    LEFT JOIN pls_auditoria_conta_grupo grupo_conta
        ON grupo_conta.nr_seq_analise = a.nr_sequencia
       AND grupo_conta.nr_seq_grupo = a.nr_seq_grupo_auditor
       AND grupo_conta.nr_sequencia = (
           SELECT MAX(grupo_atual.nr_sequencia)
           FROM pls_auditoria_conta_grupo grupo_atual
           WHERE grupo_atual.nr_seq_analise = a.nr_sequencia
             AND grupo_atual.nr_seq_grupo = a.nr_seq_grupo_auditor
       )
    LEFT JOIN pls_grupo_auditor grupo_auditor
        ON grupo_auditor.nr_sequencia = grupo_conta.nr_seq_grupo
    LEFT JOIN pls_protocolo_conta proto
        ON proto.nr_sequencia = a.nr_seq_protocolo
    LEFT JOIN pls_analise_conta analise
        ON analise.nr_sequencia = a.nr_sequencia
    WHERE a.nr_id_transacao = (
        SELECT MAX(atual.nr_id_transacao)
        FROM pls_analise_conta_temp atual
        WHERE atual.nr_sequencia = a.nr_sequencia
      )
      AND (:nr_seq_analise IS NULL OR a.nr_sequencia = :nr_seq_analise)
      AND (:guide_type IS NULL OR a.ds_tipo_guia = :guide_type)
      AND (:audit_status IS NULL OR a.ds_status = :audit_status)
      AND (:batch_number IS NULL OR a.nr_seq_lote_protocolo = :batch_number)
      AND (:batch_protocol IS NULL OR a.nr_seq_protocolo = :batch_protocol)
      AND (:beneficiary_code IS NULL OR a.nr_seq_segurado = :beneficiary_code)
      AND (:operator_guide IS NULL OR a.cd_guia = :operator_guide)
      AND (:analysis_origin IS NULL OR a.ds_origem_analise = :analysis_origin)
      AND (:release_audit_alert = 0 OR a.dt_prazo_analise < TRUNC(SYSDATE) + 1)
      AND (
          :beneficiary_name IS NULL
          OR UPPER(a.nm_segurado) LIKE '%' || UPPER(:beneficiary_name) || '%'
      )
      AND (:original_value_from IS NULL OR a.ds_vl_apresentado >= :original_value_from)
      AND (:original_value_to IS NULL OR a.ds_vl_apresentado <= :original_value_to)
      AND (
          :date_filter IS NULL
          OR :date_from IS NULL
          OR CASE :date_filter
              WHEN 'receivedDate' THEN CASE
                  WHEN a.ie_origem_analise IN (4, 8) THEN (
                      SELECT MAX(prec.dt_apresentacao_lote)
                      FROM pls_rec_glosa_conta crec
                      JOIN pls_rec_glosa_protocolo prec
                          ON prec.nr_sequencia = crec.nr_seq_protocolo
                      WHERE crec.nr_seq_analise = a.nr_sequencia
                  )
                  ELSE proto.dt_recebimento
              END
              WHEN 'startDate' THEN a.dt_analise
              WHEN 'endDate' THEN analise.dt_liberacao_analise
          END >= TO_DATE(:date_from, 'YYYY-MM-DD')
      )
      AND (
          :date_filter IS NULL
          OR :date_to IS NULL
          OR CASE :date_filter
              WHEN 'receivedDate' THEN CASE
                  WHEN a.ie_origem_analise IN (4, 8) THEN (
                      SELECT MAX(prec.dt_apresentacao_lote)
                      FROM pls_rec_glosa_conta crec
                      JOIN pls_rec_glosa_protocolo prec
                          ON prec.nr_sequencia = crec.nr_seq_protocolo
                      WHERE crec.nr_seq_analise = a.nr_sequencia
                  )
                  ELSE proto.dt_recebimento
              END
              WHEN 'startDate' THEN a.dt_analise
              WHEN 'endDate' THEN analise.dt_liberacao_analise
          END < TO_DATE(:date_to, 'YYYY-MM-DD') + 1
      )
      AND (
          :provider_name IS NULL
          OR UPPER(a.nm_prestador_f) LIKE '%' || UPPER(:provider_name) || '%'
      )
      AND (:responsible_group IS NULL OR a.nr_seq_grupo_auditor = :responsible_group)
      AND (
          :auditor_responsibility = 'all'
          OR (
              :auditor_responsibility = 'mine'
              AND UPPER(TRIM(grupo_conta.nm_auditor_atual)) = UPPER(TRIM(:current_username))
          )
          OR (
              :auditor_responsibility = 'assigned'
              AND TRIM(grupo_conta.nm_auditor_atual) IS NOT NULL
          )
          OR (
              :auditor_responsibility = 'unassigned'
              AND TRIM(grupo_conta.nm_auditor_atual) IS NULL
          )
      )
    ORDER BY a.dt_analise DESC
"""


def format_date(value: datetime | None) -> str:
    return value.strftime("%d/%m/%Y") if value else "—"


def format_currency(value: Any) -> str:
    amount = Decimal(str(value or 0))
    return f"R$ {amount:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def get_audit_list_data(
    connection: Any,
    nr_seq_analise: int | None = None,
    guide_type: str | None = None,
    audit_status: str | None = None,
    auditor_responsibility: str = "all",
    current_username: str | None = None,
    responsible_group: int | None = None,
    batch_number: int | None = None,
    batch_protocol: int | None = None,
    provider_name: str | None = None,
    original_value_from: float | None = None,
    original_value_to: float | None = None,
    date_filter: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    beneficiary_code: int | None = None,
    beneficiary_name: str | None = None,
    operator_guide: str | None = None,
    release_audit_alert: bool = False,
    analysis_origin: str | None = None,
) -> list[dict[str, Any]]:
    """Obtém a versão mais recente de cada auditoria diretamente do Oracle."""
    cursor = connection.cursor()

    try:
        cursor.execute(
            AUDIT_LIST_DATA_SQL,
            {
                "nr_seq_analise": nr_seq_analise,
                "guide_type": guide_type,
                "audit_status": audit_status,
                "auditor_responsibility": auditor_responsibility,
                "current_username": current_username,
                "responsible_group": responsible_group,
                "batch_number": batch_number,
                "batch_protocol": batch_protocol,
                "provider_name": provider_name,
                "original_value_from": original_value_from,
                "original_value_to": original_value_to,
                "date_filter": date_filter,
                "date_from": date_from.isoformat() if date_from else None,
                "date_to": date_to.isoformat() if date_to else None,
                "beneficiary_code": beneficiary_code,
                "beneficiary_name": beneficiary_name,
                "operator_guide": operator_guide,
                "release_audit_alert": 1 if release_audit_alert else 0,
                "analysis_origin": analysis_origin,
            },
        )
        columns = [column[0].lower() for column in cursor.description]

        return [
            {
                "nrSeqAnalise": item["nr_seq_analise"],
                "nrIdTransacao": item["nr_id_transacao"],
                "status": item["ds_status"] or "—",
                "responsible": str(item["responsavel"] or "").strip() or "—",
                "batch": str(item["lote"] or "—"),
                "protocol": str(item["protocolo"] or "—"),
                "operatorGuide": str(item["guia_operadora"] or "—"),
                "type": str(item["tipo"] or "—"),
                "accountType": str(item["tipo_conta"] or "—"),
                "analysisOrigin": str(item["origem_analise"] or "—"),
                "group": str(item["grupo_responsavel"] or item["nr_seq_grupo_auditor"] or "—"),
                "provider": str(item["prestador"] or "").strip() or "—",
                "beneficiary": str(item["beneficiario"] or "").strip() or "—",
                "codBeneficiario": str(item["cod_beneficiario"] or "—"),
                "receivedDate": format_date(item["dt_recebimento"]),
                "startDate": format_date(item["dt_inicio"]),
                "endDate": format_date(item["dt_fim"]),
                "presentedValue": format_currency(item["vl_apresentado"]),
                "calculatedValue": format_currency(item["vl_calculado"]),
                "discountedValue": format_currency(item["vl_glosa"]),
                "releasedValue": format_currency(item["vl_liberado"]),
                "priority": "—",
                "category": "—",
            }
            for row in cursor.fetchall()
            for item in [dict(zip(columns, row))]
        ]
    finally:
        cursor.close()
