export function normalizeFilterText(value) {
  return String(value ?? "")
    .trim()
    .toLocaleLowerCase("pt-BR");
}
