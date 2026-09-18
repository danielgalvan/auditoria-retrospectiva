/** Formata data e hora para exibição nas telas em português do Brasil. */
export function formatDateTime(value, fallback = "—") {
  if (!value) return fallback;

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}
