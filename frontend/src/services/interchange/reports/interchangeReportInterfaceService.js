import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { jsonRequestOptions, requestBlob, requestJson } from "../../common/apiRequest.js";
import { downloadBlob } from "../../../utils/downloadBlob";

function getConnection() {
  return getSessionConnection();
}

export async function getSavedInterchangeReport(auditNumber) {
  const connection = getConnection();
  const params = new URLSearchParams({ connection });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/interchange-report?${params}`,
    {},
    "Erro ao carregar relatório de intercâmbio",
  );
}

export async function saveInterchangeReport(auditNumber, data) {
  const connection = getConnection();
  return requestJson(
    `${API_URL}/audits/${auditNumber}/interchange-report?connection=${encodeURIComponent(connection)}`,
    jsonRequestOptions("PUT", data),
    "Erro ao salvar relatório de intercâmbio",
  );
}

export async function deleteInterchangeReport(auditNumber) {
  const connection = getConnection();
  const params = new URLSearchParams({ connection });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/interchange-report?${params}`,
    { method: "DELETE" },
    "Erro ao excluir relatório de intercâmbio",
  );
}

export async function downloadInterchangeReportPdf(auditNumber) {
  const connection = getConnection();
  const params = new URLSearchParams({ connection });
  const blob = await requestBlob(
    `${API_URL}/audits/${auditNumber}/interchange-report/pdf?${params}`,
    {},
    "Erro ao exportar PDF do relatório de intercâmbio",
  );
  downloadBlob(blob, `intercambio-${auditNumber}.pdf`);
}
