import { API_URL } from "./apiConfig";

export async function getAuditHistory(auditNumber, beneficiaryCode) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const params = new URLSearchParams({
    connection,
    nr_seq_segurado: beneficiaryCode,
  });
  const response = await fetch(`${API_URL}/audits/${auditNumber}/history?${params}`, {
    credentials: "include",
    headers: { "X-Client-Source": "AuditHistory" },
  });
  if (!response.ok) {
    const responseBody = await response.json().catch(() => null);
    const detail = responseBody?.detail || "Sem detalhe retornado pelo servidor.";
    const error = new Error(detail);
    error.status = response.status;
    error.url = response.url;
    error.responseBody = responseBody;
    throw error;
  }
  return response.json();
}

export async function downloadAuditHistory(auditNumber, beneficiaryCode) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const params = new URLSearchParams({ connection, nr_seq_segurado: beneficiaryCode });
  const response = await fetch(`${API_URL}/audits/${auditNumber}/history/export?${params}`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error("Erro ao exportar histórico");

  const blob = await response.blob();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `auditoria-${auditNumber}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

export async function downloadAuditHistoryPdf(auditNumber, beneficiaryCode) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const params = new URLSearchParams({ connection, nr_seq_segurado: beneficiaryCode });
  const response = await fetch(`${API_URL}/audits/${auditNumber}/history/pdf?${params}`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error("Erro ao exportar PDF do histórico");

  const link = document.createElement("a");
  link.href = URL.createObjectURL(await response.blob());
  link.download = `auditoria-${auditNumber}.pdf`;
  link.click();
  URL.revokeObjectURL(link.href);
}
