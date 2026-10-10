"""Consulta honorários via package Oracle."""

from typing import Any
import oracledb


def get_account_honoraria(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int, nr_seq_conta: int
) -> list[dict[str, Any]]:
    c = connection.cursor()
    out = c.var(oracledb.CURSOR)
    r = None
    try:
        c.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_HONORARIOS",
            [nr_seq_analise, nr_id_transacao, nr_seq_conta, out],
        )
        r = out.getvalue()
        cols = [x[0].lower() for x in r.description]
        return [
            {
                "id": str(z["nr_seq_honorario"]),
                "accountNumber": str(z["nr_seq_conta"] or ""),
                "guideNumber": str(z["cd_guia"] or "Não informada"),
                "guideLabel": "Honorários",
                "procedureAccountId": str(z["nr_seq_conta_proc"] or ""),
                "occurrenceCount": int(z.get("qt_ocorrencias") or 0),
                "procedureCode": str(z.get("cd_procedimento") or ""),
                "procedureDescription": (z.get("ds_procedimento") or "").strip(),
                "professionalName": (z.get("nm_prestador_exec") or "").strip(),
                "participationDegree": (z.get("ds_grau_partic") or "").strip(),
                "participationCode": str(z.get("cd_grau_partic_tiss") or ""),
                "billedQuantity": z.get("qt_liberado") or 1,
                "currentValue": z.get("vl_apresentado_hi"),
                "auditedValue": z.get("vl_glosa_hi"),
                "finalValue": z.get("vl_liberado_hi"),
            }
            for z in (dict(zip(cols, v)) for v in r.fetchall())
        ]
    finally:
        try:
            if r is not None:
                r.close()
        finally:
            c.close()
