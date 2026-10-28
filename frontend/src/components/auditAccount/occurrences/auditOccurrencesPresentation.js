export const STATUS_LEGEND = [
  { label: "Pendente", color: "#f2b600" },
  { label: "Analisada e Ativa", color: "#b941f5" },
  { label: "Analisada e Inativa", color: "#a4a4a4" },
  { label: "Informativa", color: "#1684cd" },
  { label: "Sem fluxo", color: "#ff8b13" },
  { label: "Pendente de análise", color: "#ffe353" },
];

export function getOccurrenceType(type) {
  const normalizedType = String(type || "")
    .trim()
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (normalizedType === "glosa") {
    return { value: "glosa", label: "Glosa", className: "is-glosa" };
  }
  if (normalizedType === "ocorrencia") {
    return { value: "occurrence", label: "Ocorrência", className: "is-occurrence" };
  }
  return { value: "unknown", label: "Tipo não informado", className: "is-unknown" };
}

export function getStatusColor(status) {
  const normalizedStatus = String(status)
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (normalizedStatus.startsWith("pendente de")) return "#ffe353";

  return (
    STATUS_LEGEND.find(
      (item) => item.label.toLocaleLowerCase("pt-BR") === String(status).toLocaleLowerCase("pt-BR"),
    )?.color || "#a4a4a4"
  );
}
