import { formatCurrency, isPositiveCurrency, parseCurrency } from "../../../utils/currency";
import { createElement } from "react";
import BillingItemAlerts from "./BillingItemAlerts";

const quantityFormatter = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 4 });

export function createItemColumns({
  includeUnit = false,
  includeAlerts = true,
  includeEndDate = false,
  includeExecutionDateTimes = false,
  executionStartField = "procedureStartDateTime",
  executionEndField = "procedureEndDateTime",
  onOpenOccurrences,
}) {
  const columns = [
    { label: "Guia", value: (item) => item.guideNumber || "—" },
    {
      label: includeExecutionDateTimes ? "Data/hora" : "Data/hora inicial",
      value: (item) => item.startDateTime || [item.date, item.startTime].filter(Boolean).join(" "),
    },
    ...(includeExecutionDateTimes
      ? [
          {
            label: "Data/hora inicial",
            value: (item) => item[executionStartField] || "—",
          },
          {
            label: "Data/hora final",
            value: (item) => item[executionEndField] || "—",
          },
        ]
      : []),
    { label: "Tabela", value: (item) => item.tableDescription || item.table },
    { label: "Código", value: (item) => item.number },
    {
      label: "Descrição",
      value: (item) =>
        createElement(
          "span",
          { className: "account-item-description", title: item.type || undefined },
          item.type,
        ),
    },
  ];
  if (includeAlerts) {
    columns.splice(2 + (includeExecutionDateTimes ? 2 : 0), 0, {
      label: "Alertas",
      title: "Indica itens com ocorrências",
      value: (item) =>
        createElement(BillingItemAlerts, {
          item,
          onOpenOccurrences,
          contextLabel: "neste item",
        }),
      className: () => "billing-item-occurrence-alert-cell",
      headerClassName: "billing-item-occurrence-alert-cell",
    });
  }
  if (includeEndDate) {
    columns.splice(1, 0, { label: "Data/hora final", value: (item) => item.endDateTime });
  }
  if (includeUnit) {
    columns.push({
      label: "Un. medida",
      title: "Unidade de medida",
      value: (item) => item.unit || "UN",
    });
  }
  columns.push(
    {
      label: "Valor unit.",
      title: "Valor unitário",
      value: (item) => item.unitValue,
      isCurrency: true,
    },
    { label: "Qtd. cobrada", title: "Quantidade cobrada", value: (item) => item.billedQuantity },
    { label: "Valor total", value: (item) => item.currentValue, isCurrency: true },
    {
      label: "Qtd. glosas",
      title: "Quantidade glosada no item",
      value: (item) => item.discountedItemQuantity ?? 0,
    },
    {
      label: "Valor glosa total",
      title: "Valor total glosado",
      value: (item) => item.auditedValue,
      isCurrency: true,
      className: (item) => (isPositiveCurrency(item.auditedValue) ? "discount-value" : ""),
    },
    {
      label: "Qtd. autorizada",
      title: "Quantidade autorizada",
      value: (item) => item.finalQuantity,
    },
    {
      label: "Analisado",
      title: "S: quantidade pendente igual a zero. N: quantidade pendente maior que zero.",
      value: (item) => (item.isAnalyzed ? "S" : "N"),
    },
    {
      label: "Valor final",
      value: (item) => calculatePaidValue(item.currentValue, item.auditedValue),
      isCurrency: true,
      className: (item) =>
        isPositiveCurrency(calculatePaidValue(item.currentValue, item.auditedValue))
          ? "final-value"
          : "",
    },
  );
  return columns;
}

export function providerDetails() {
  return [
    { label: "Nº da conta", value: (_, account) => account.number },
    { label: "Guias na conta", value: (_, account) => account.guideNumbers.join(", ") },
    { label: "Contratado", value: (audit) => audit?.provider },
    { label: "Hosp.", value: (audit) => audit?.provider },
  ];
}

export function procedureDetails(billingHeader = {}) {
  return [
    { label: "Nº da conta", value: (_, account) => account.number },
    { label: "Guias na conta", value: (_, account) => account.guideNumbers.join(", ") },
    { label: "Contratado", value: (audit) => audit?.provider },
    {
      label: "Tipo Faturamento",
      value: () => billingHeader?.billingType,
      showInHeader: true,
    },
    {
      label: "Nº Guia Prestador",
      value: (_, account) => getDistinctItemValues(account.items, "providerGuideNumber"),
    },
    { label: "Rede", value: (_, account) => getDistinctItemValues(account.items, "network") },
    { label: "Período Faturamento", value: (audit) => audit?.receivedDate },
    {
      label: "Urgência/Emergência",
      value: (_, account) => getDistinctItemValues(account.items, "urgency"),
    },
    {
      label: "Tipo Internação",
      value: (_, account) => getDistinctItemValues(account.items, "admissionType"),
    },
  ];
}

export function simpleDetails(label, value) {
  return [
    { label: "Nº da conta", value: (_, account) => account.number },
    { label: "Guias na conta", value: (_, account) => account.guideNumbers.join(", ") },
    { label: "Contratado", value: (audit) => audit?.provider },
    { label, value },
  ];
}

export function formatAccountProviders(providers = []) {
  const uniqueProviders = new Map();
  providers.forEach((provider) => {
    const code = String(provider.code || "").trim();
    const name = String(provider.name || "").trim();
    if (!code && !name) return;
    uniqueProviders.set(`${code}\u0000${name}`, [code, name].filter(Boolean).join(" — "));
  });
  return [...uniqueProviders.values()].join("; ");
}

function getDistinctItemValues(items, key) {
  return [...new Set(items.map((item) => item[key]).filter(Boolean))].join(", ");
}

export function calculateTotals(items) {
  const total = items.reduce((sum, item) => sum + parseCurrency(item.currentValue), 0);
  const discount = items.reduce((sum, item) => sum + parseCurrency(item.auditedValue), 0);
  return {
    total: formatCurrency(total),
    discount: formatCurrency(discount),
    final: formatCurrency(total - discount),
  };
}

export function calculateQuantityTotals(items = []) {
  const totals = items.reduce(
    (result, item) => {
      const billed = Number(item.billedQuantity ?? item.summaryBilledQuantity) || 0;
      const discounted =
        Number(
          item.summaryDiscountedQuantity ??
            item.discountedItemQuantity ??
            billed - (Number(item.finalQuantity) || 0),
        ) || 0;
      const authorized =
        Number(item.summaryAuthorizedQuantity ?? item.finalQuantity ?? billed - discounted) || 0;

      result.billed += billed;
      result.discounted += discounted;
      result.authorized += authorized;
      result.pending += calculatePendingItemQuantity(item);
      return result;
    },
    { billed: 0, discounted: 0, authorized: 0, pending: 0 },
  );

  return {
    billed: quantityFormatter.format(totals.billed),
    discounted: quantityFormatter.format(totals.discounted),
    authorized: quantityFormatter.format(totals.authorized),
    pending: quantityFormatter.format(totals.pending),
  };
}

export function calculatePendingItemQuantity(item = {}) {
  if (item.pendingItemQuantity !== undefined && item.pendingItemQuantity !== null) {
    return Number(item.pendingItemQuantity) || 0;
  }
  const billed = Number(item.billedQuantity ?? item.summaryBilledQuantity) || 0;
  const discounted = Number(item.summaryDiscountedQuantity ?? item.discountedItemQuantity) || 0;
  const authorized = Number(item.summaryAuthorizedQuantity ?? item.finalQuantity) || 0;
  return Math.max(0, billed - discounted - authorized);
}

function calculatePaidValue(total, discount) {
  return formatCurrency(parseCurrency(total) - parseCurrency(discount));
}
