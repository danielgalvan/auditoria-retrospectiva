const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function parseCurrency(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "bigint") return Number(value);
  if (typeof value !== "string") return 0;

  const normalized = value.replace(/[^0-9,.-]/g, "").trim();
  if (!normalized) return 0;

  if (normalized.includes(",")) {
    return Number(normalized.replace(/\./g, "").replace(",", ".")) || 0;
  }

  const dots = normalized.match(/\./g)?.length || 0;
  if (dots > 1) return Number(normalized.replace(/\./g, "")) || 0;
  if (dots === 1 && normalized.split(".")[1].length === 3) {
    return Number(normalized.replace(".", "")) || 0;
  }

  return Number(normalized) || 0;
}

export function formatCurrency(value) {
  return currencyFormatter.format(parseCurrency(value));
}

export function hasCurrencyValue(value) {
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "bigint") return true;
  return typeof value === "string" && /\d/.test(value);
}

export function isPositiveCurrency(value) {
  return parseCurrency(value) > 0;
}
