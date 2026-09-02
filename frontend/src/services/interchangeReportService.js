import { API_URL } from "./apiConfig";

export async function getInterchangeReport(auditNumber, searchTransactionId) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const params = new URLSearchParams({ connection });
  if (searchTransactionId) params.set("nr_id_transacao", searchTransactionId);

  const response = await fetch(
    API_URL + "/audits/" + auditNumber + "/interchange-report?" + params,
    {
      credentials: "include",
      headers: { "X-Client-Source": "InterchangeReport" },
    },
  );
  if (!response.ok) throw new Error("Erro ao carregar relatório de intercâmbio");
  return response.json();
}
