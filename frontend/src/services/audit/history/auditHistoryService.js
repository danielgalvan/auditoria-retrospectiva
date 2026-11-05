import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestBlob, requestJson } from "../../common/apiRequest.js";
import { downloadBlob } from "../../../utils/downloadBlob";

export async function getAuditHistory(auditNumber, beneficiaryCode) {
  const connection = getSessionConnection();

  const params = new URLSearchParams({
    connection,
    nr_seq_segurado: beneficiaryCode,
  });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/history?${params}`,
    { headers: { "X-Client-Source": "AuditHistory" } },
    "Sem detalhe retornado pelo servidor.",
  );
}

export async function downloadAuditHistory(auditNumber, beneficiaryCode) {
  const connection = getSessionConnection();

  const params = new URLSearchParams({ connection, nr_seq_segurado: beneficiaryCode });
  const blob = await requestBlob(
    `${API_URL}/audits/${auditNumber}/history/export?${params}`,
    {},
    "Erro ao exportar histórico",
  );
  downloadBlob(blob, `auditoria-${auditNumber}.csv`);
}

export async function downloadAuditHistoryPdf(auditNumber, beneficiaryCode) {
  const connection = getSessionConnection();

  const params = new URLSearchParams({ connection, nr_seq_segurado: beneficiaryCode });
  const blob = await requestBlob(
    `${API_URL}/audits/${auditNumber}/history/pdf?${params}`,
    {},
    "Erro ao exportar PDF do histórico",
  );
  downloadBlob(blob, `auditoria-${auditNumber}.pdf`);
}
