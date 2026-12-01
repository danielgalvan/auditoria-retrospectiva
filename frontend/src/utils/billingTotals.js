import { formatCurrency, hasCurrencyValue, parseCurrency } from "./currency";
import { EMPTY_VALUE } from "./displayValue";

export const UNAVAILABLE_CURRENCY_VALUE = EMPTY_VALUE;

/** Indica se todos os itens possuem os campos monetários necessários para o cálculo. */
export function hasCompleteCurrencyValues(items, fields) {
  return items.every((item) => fields.every((field) => hasCurrencyValue(item[field])));
}

/** Soma um campo monetário dos itens aceitando valores numéricos e formatados. */
export function sumCurrencyField(items, field) {
  return items.reduce((sum, item) => sum + parseCurrency(item[field]), 0);
}

/** Formata valor monetário informado ou devolve o texto padrão de indisponibilidade. */
export function formatOptionalCurrency(value, fallback = UNAVAILABLE_CURRENCY_VALUE) {
  return hasCurrencyValue(value) ? formatCurrency(value) : fallback;
}

/** Cria o conjunto de totais indisponíveis para a estrutura apresentada pela tela. */
export function unavailableCurrencyTotals(fields) {
  return Object.fromEntries(fields.map((field) => [field, UNAVAILABLE_CURRENCY_VALUE]));
}
