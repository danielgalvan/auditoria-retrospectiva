import { API_URL } from "./apiConfig";

function getConnection() {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");
  return connection;
}

export async function getSavedInterchangeReport(auditNumber, accountNumber) {
  const connection = getConnection();
  const params = new URLSearchParams({ connection, nr_seq_conta: String(accountNumber) });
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
  if (!response.ok) throw new Error("Erro ao salvar relatório de intercâmbio");
  return response.json();
}

export async function deleteInterchangeReport(auditNumber, accountNumber) {
  const connection = getConnection();
  const params = new URLSearchParams({ connection, nr_seq_conta: String(accountNumber) });
  const response = await fetch(`${API_URL}/audits/${auditNumber}/interchange-report?${params}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!response.ok) throw new Error("Erro ao excluir relatório de intercâmbio");
  return response.json();
}

export async function downloadInterchangeReportPdf(auditNumber, accountNumber) {
  const connection = getConnection();
  const params = new URLSearchParams({ connection, nr_seq_conta: String(accountNumber) });
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/interchange-report/pdf?${params}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Erro ao exportar PDF do relatório de intercâmbio");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await response.blob());
  link.download = `intercambio-${auditNumber}-${accountNumber}.pdf`;
  link.click();
  URL.revokeObjectURL(link.href);
}
