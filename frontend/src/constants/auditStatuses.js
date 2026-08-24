export const AUDIT_STATUSES = [
  { value: "Em auditoria", color: "#ff8175" },
  { value: "Aguardando auditoria", color: "#a4a4a4" },
  { value: "Atendimento cancelado", color: "#111111" },
  { value: "Atendimento encerrado", color: "#7dcf00" },
  { value: "Liberado para fechamento", color: "#3967df" },
  { value: "Atendimento sem auditoria", color: "#b348f1" },
  { value: "Em processamento", color: "#ffd31b" },
  { value: "Aguardando guia", color: "#73b500" },
  { value: "Aguardando justificativa", color: "#08c3b2" },
  { value: "Pendente de consistência", color: "#ff9012" },
];

export const AUDIT_STATUS_BY_VALUE = Object.fromEntries(
  AUDIT_STATUSES.map((status) => [status.value, status]),
);
