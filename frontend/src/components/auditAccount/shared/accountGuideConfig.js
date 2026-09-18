import { formatCurrency, isPositiveCurrency, parseCurrency } from "../../../utils/currency";

export function createItemColumns({
  includeUnit = false,
  includeAlerts = true,
  includeEndDate = true,
  includePort = false,
}) {
  const columns = [
    {
      label: "Data/hora inicial",
      value: (item) => item.startDateTime || [item.date, item.startTime].filter(Boolean).join(" "),
    },
    { label: "Tabela", value: (item) => item.tableDescription || item.table },
    { label: "Código", value: (item) => item.number },
    { label: "Descrição", value: (item) => item.type },
  ];
  if (includeAlerts) {
    columns.splice(2, 0, { label: "Alertas", value: () => "" });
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
    { label: "Valor unit.", title: "Valor unitário", value: (item) => item.unitValue },
    ...(includePort ? [{ label: "Porte", value: (item) => item.port }] : []),
    { label: "Qtd. cobrada", title: "Quantidade cobrada", value: (item) => item.billedQuantity },
    { label: "Valor total", value: (item) => item.currentValue },
    {
      label: "Qtd. item glosa",
      title: "Quantidade de itens glosados",
      value: (item) => item.discountedItemQuantity ?? 0,
    },
    {
      label: "Valor glosa total",
      title: "Valor total glosado",
      value: (item) => item.auditedValue,
      className: (item) => (isPositiveCurrency(item.auditedValue) ? "discount-value" : ""),
    },
    {
      label: "Qtd. autorizada",
      title: "Quantidade autorizada",
      value: (item) => item.finalQuantity,
    },
    {
      label: "Valor final",
      value: (item) => calculatePaidValue(item.currentValue, item.auditedValue),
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
    { label: "Guia Operadora", value: (_, guide) => guide.number },
    { label: "Contratado", value: (audit) => audit?.provider },
    { label: "Hosp.", value: (audit) => audit?.provider },
  ];
}

export function procedureDetails() {
  return [
    { label: "Guia Operadora", value: (_, guide) => guide.number },
    { label: "Guia Principal", value: (_, guide) => guide.number },
    { label: "Nº Guia Prestador", value: (_, guide) => guide.items[0]?.providerGuideNumber },
    { label: "Contratado", value: (audit) => audit?.provider },
    { label: "Rede", value: (_, guide) => guide.items[0]?.network },
    { label: "Período Faturamento", value: (audit) => audit?.receivedDate },
    { label: "Urgência/Emergência", value: (_, guide) => guide.items[0]?.urgency },
    { label: "Tipo Faturamento", value: (audit) => audit?.category },
    { label: "Tipo Internação", value: (_, guide) => guide.items[0]?.admissionType },
  ];
}

export function simpleDetails(label, value) {
  return [
    { label: "Guia Operadora", value: (_, guide) => guide.number },
    { label: "Contratado", value: (audit) => audit?.provider },
    { label, value },
  ];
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

function calculatePaidValue(total, discount) {
  return formatCurrency(parseCurrency(total) - parseCurrency(discount));
}
