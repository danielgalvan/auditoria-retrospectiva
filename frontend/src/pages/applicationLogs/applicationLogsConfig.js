export const APPLICATION_LOG_CATEGORIES = [
  ["", "Todas"],
  ["ACCESS", "Acesso"],
  ["CHANGE", "Alteração"],
  ["INTEGRATION", "Integração"],
  ["ERROR", "Erro"],
  ["PERFORMANCE", "Desempenho"],
];

export const APPLICATION_LOG_CATEGORY_LABELS = Object.fromEntries(
  APPLICATION_LOG_CATEGORIES.filter(([value]) => value),
);

export const APPLICATION_LOG_OUTCOMES = [
  ["", "Todos"],
  ["STARTED", "Iniciado"],
  ["SUCCEEDED", "Concluído"],
  ["FAILED", "Falhou"],
  ["PARTIAL", "Parcial"],
  ["DENIED", "Negado"],
];

export const APPLICATION_LOG_OUTCOME_LABELS = Object.fromEntries(
  APPLICATION_LOG_OUTCOMES.filter(([value]) => value),
);

export function formatApplicationLogTimestamp(timestamp) {
  if (!timestamp) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(timestamp));
}

export function defaultApplicationLogPeriod() {
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - 6);
  const toInputDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };
  return { dateFrom: toInputDate(start), dateTo: toInputDate(today) };
}
