export const EMPTY_VALUE = "—";

export function displayValue(value) {
  if (value == null) return EMPTY_VALUE;
  if (typeof value === "string") {
    const normalized = value.trim().toLocaleLowerCase("pt-BR");
    if (!normalized || normalized === "n/a" || normalized === "informar valor") {
      return EMPTY_VALUE;
    }
  }
  return value;
}
