export const APPLICATION_LOG_CATEGORIES = [
  ["", "Todos"],
  ["error", "Erros"],
  ["change", "Alterações"],
  ["query", "Consultas"],
  ["procedure", "Procedures"],
  ["access", "Acessos"],
];

export const APPLICATION_LOG_CATEGORY_LABELS = {
  error: "Erro",
  change: "Alteração",
  query: "Consulta",
  procedure: "Procedure",
  access: "Acesso",
};

export function formatApplicationLogTimestamp(timestamp) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(timestamp));
}
