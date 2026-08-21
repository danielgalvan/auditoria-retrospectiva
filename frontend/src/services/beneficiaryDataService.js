import { API_URL } from "./apiConfig";

export async function getBeneficiaryData(nrSeqAnalise) {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const response = await fetch(
    `${API_URL}/audits/${nrSeqAnalise}/beneficiary?connection=${encodeURIComponent(connection)}`,
    { credentials: "include" },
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
