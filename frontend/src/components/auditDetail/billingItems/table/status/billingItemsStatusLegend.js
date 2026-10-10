// Cadastro Tasy: TASY_LEGENDA 2350 / OBJETO_SCHEMATIC_LEGENDA 11784.
// A regra compara W_PLS_ANALISE_ITEM.IE_STATUS_ANALISE para linhas diferentes de T.
export const BILLING_ITEMS_STATUS_LEGEND = {
  V: { color: "#7BCC00", label: "Liberado" },
  E: { color: "#E63535", label: "Impeditivo" },
  A: { color: "#F2BE00", label: "Pendente" },
  C: { color: "#000000", label: "Cancelado" },
  I: { color: "#0080FF", label: "Indeferido" },
};

export function getBillingItemsStatusLegend(status) {
  return BILLING_ITEMS_STATUS_LEGEND[String(status || "").trim()] || null;
}
