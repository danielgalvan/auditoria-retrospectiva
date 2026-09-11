export const BILLING_ITEM_ANALYSIS_STATUS = {
  E: {
    color: "#d63939",
    label: "Impede o andamento da análise",
    description: "Tem ocorrências que impedem o andamento do fluxo de análise.",
  },
  A: {
    color: "#f2b700",
    label: "Pendente de análise",
    description: "Tem ocorrências pendentes de análise pelo grupo auditor responsável.",
  },
  V: {
    color: "#2d8a4a",
    label: "Análise concluída",
    description: "Não há ocorrências pendentes de análise ou o item foi liberado pelo sistema.",
  },
};

export function getBillingItemAnalysisStatus(status) {
  return BILLING_ITEM_ANALYSIS_STATUS[String(status || "").trim()] || null;
}
