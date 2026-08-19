const API_URL = "http://localhost:5174";

export async function getAuditHistory(auditNumber) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(`${API_URL}/audits/${auditNumber}/history?connection=${encodeURIComponent(connection)}`, { credentials: "include" });
  if (!response.ok) throw new Error("Erro ao buscar histórico da auditoria");
  return response.json();
}

export async function downloadAuditHistory(auditNumber) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(`${API_URL}/audits/${auditNumber}/history/export?connection=${encodeURIComponent(connection)}`, { credentials: "include" });
  if (!response.ok) throw new Error("Erro ao exportar histórico");

  const blob = await response.blob();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `auditoria-${auditNumber}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

export async function downloadAuditHistoryPdf(auditNumber) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(`${API_URL}/audits/${auditNumber}/history/pdf?connection=${encodeURIComponent(connection)}`, { credentials: "include" });
  if (!response.ok) throw new Error("Erro ao exportar PDF do histórico");

  const link = document.createElement("a");
  link.href = URL.createObjectURL(await response.blob());
  link.download = `auditoria-${auditNumber}.pdf`;
  link.click();
  URL.revokeObjectURL(link.href);
}
