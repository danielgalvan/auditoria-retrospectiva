export const PRE_TECHNICAL_AUDIT_STATUS_CODE = "ETAPA_ANTERIOR_AUDITORIA_TECNICA";

export const AUDIT_STATUSES = [
  { code: "A", value: "Em auditoria", color: "#ff8175" },
  { code: "G", value: "Aguardando auditoria", color: "#a4a4a4" },
  { code: "C", value: "Atendimento cancelado", color: "#111111" },
  { code: "T", value: "Atendimento encerrado", color: "#7dcf00" },
  { code: "L", value: "Liberado para fechamento", color: "#3967df" },
  { code: "S", value: "Atendimento sem auditoria", color: "#b348f1" },
  { code: "P", value: "Em processamento", color: "#ffd31b" },
  { code: "X", value: "Aguardando guia", color: "#73b500" },
  { code: "J", value: "Aguardando justificativa", color: "#08c3b2" },
  { code: "D", value: "Pendente de consistência", color: "#ff9012" },
  { code: "AUDITORIA_TECNICA_FINALIZADA", value: "Auditoria técnica finalizada", color: "#0F766E" },
  {
    code: PRE_TECHNICAL_AUDIT_STATUS_CODE,
    value: "Em etapa anterior à auditoria técnica",
    color: "#A16207",
  },
];

export const AUDIT_STATUS_LEGENDS = AUDIT_STATUSES;

export const AUDIT_STATUS_BY_VALUE = Object.fromEntries(
  AUDIT_STATUS_LEGENDS.map((status) => [status.value, status]),
);
