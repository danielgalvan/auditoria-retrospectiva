import { API_URL } from "./apiConfig";

export async function getAudits(
  nrSeqAnalise,
  auditorResponsibility = "all",
  guideType,
) {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const params = new URLSearchParams({ connection });

  if (nrSeqAnalise) {
    params.set("nr_seq_analise", nrSeqAnalise);
  }

  if (auditorResponsibility !== "all") {
    params.set("auditor_responsibility", auditorResponsibility);
  }

  if (guideType) {
    params.set("guide_type", guideType);
  }

  const response = await fetch(
    `${API_URL}/audits/?${params}`,
    { credentials: "include" },
  );

  if (!response.ok) {
    throw new Error("Erro ao buscar auditorias");
  }

  return response.json();
}
