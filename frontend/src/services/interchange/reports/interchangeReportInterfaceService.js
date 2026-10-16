import { API_URL, getSessionConnection } from "../../common/apiConfig";

function getConnection() {
  return getSessionConnection();
}

export async function getSavedInterchangeReport(auditNumber) {
  const connection = getConnection();
  const params = new URLSearchParams({ connection });
  const response = await fetch(`${API_URL}/audits/${auditNumber}/interchange-report?${params}`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error("Erro ao carregar relatório de intercâmbio");
  return response.json();
}

export async function saveInterchangeReport(auditNumber, data) {
  const connection = getConnection();
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/interchange-report?connection=${encodeURIComponent(connection)}`,
    {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
  );
  if (!response.ok) {
    const body = typeof response.json === "function" ? await response.json().catch(() => ({})) : {};
    throw new Error(body.detail || "Erro ao salvar relatório de intercâmbio");
  }
  return response.json();
}

export async function deleteInterchangeReport(auditNumber) {
  const connection = getConnection();
  const params = new URLSearchParams({ connection });
  const response = await fetch(`${API_URL}/audits/${auditNumber}/interchange-report?${params}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!response.ok) throw new Error("Erro ao excluir relatório de intercâmbio");
  return response.json();
}

export async function downloadInterchangeReportPdf(auditNumber) {
  const connection = getConnection();
  const params = new URLSearchParams({ connection });
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/interchange-report/pdf?${params}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Erro ao exportar PDF do relatório de intercâmbio");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await response.blob());
  link.download = `intercambio-${auditNumber}.pdf`;
  link.click();
  URL.revokeObjectURL(link.href);
}
