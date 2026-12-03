const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function parseCurrency(value) {
  return parseCurrencyOrNull(value) ?? 0;
}

export function parseCurrencyOrNull(value, { decimalPointIsThousands = true } = {}) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "bigint") {
    const amount = Number(value);
    return Number.isFinite(amount) ? amount : null;
  }
  if (typeof value !== "string") return null;

  const normalized = value.replace(/[^0-9,.-]/g, "").trim();
  if (!normalized) return null;

  let amount;
  if (normalized.includes(",")) {
    amount = Number(normalized.replace(/\./g, "").replace(",", "."));
  } else {
    const dots = normalized.match(/\./g)?.length || 0;
    if (
      dots > 1 ||
      decimalPointIsThousands === "always" ||
      (decimalPointIsThousands === true && dots === 1 && normalized.split(".")[1].length === 3)
    ) {
      amount = Number(normalized.replace(/\./g, ""));
    } else {
      amount = Number(normalized);
    }
  }
  return Number.isFinite(amount) ? amount : null;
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
