import { API_URL } from "./apiConfig";

export async function getBeneficiaryData(nrSeqAnalise, nrIdTransacao, { signal } = {}) {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const response = await fetch(
    `${API_URL}/audits/${nrSeqAnalise}/beneficiary?connection=${encodeURIComponent(connection)}&nr_id_transacao=${encodeURIComponent(nrIdTransacao)}`,
    {
      credentials: "include",
      signal,
      headers: {
        "X-Client-Source": "frontend/src/services/beneficiaryDataService.js:10",
        "X-Client-Alert-Source": "frontend/src/components/auditDetail/AuditDetail.jsx:63",
      },
    },
  );

  if (response.status === 404) {
    const error = new Error("Beneficiário não encontrado na visão do Tasy");
    error.code = "BENEFICIARY_NOT_FOUND";
    throw error;
  }

  if (!response.ok) {
    throw new Error("Erro ao buscar dados do beneficiário");
  }

  return response.json();
}
