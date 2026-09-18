import { getBillingItemAnalysisStatus } from "../../auditDetail/billingItems/billingItemAnalysisStatus";
import {
  formatOptionalCurrency,
  hasCompleteCurrencyValues,
  sumCurrencyField,
  unavailableCurrencyTotals,
} from "../../../utils/billingTotals";

export function buildGuideDefinitions(items) {
  const guidesByNumber = new Map();

  items.forEach((item) => {
    const number = item.guideNumber || item.number;
    if (!number) return;

    if (!guidesByNumber.has(number)) {
      guidesByNumber.set(number, {
        number,
        groupLabel: item.groupLabel || "Guia",
        label: item.type || "Tipo de guia não informado",
        status:
          item.guideStatus ||
          getBillingItemAnalysisStatus(item.status)?.label ||
          "Status não informado",
        items: uniqueGuideItems(item.guideItems || []),
      });
      return;
    }

    const guide = guidesByNumber.get(number);
    guide.items = uniqueGuideItems([...guide.items, ...(item.guideItems || [])]);
  });

  return [...guidesByNumber.values()];
}

export function calculateGuideTotals(items) {
  if (!items.length || !hasCompleteCurrencyValues(items, ["currentValue", "auditedValue"])) {
    return unavailableCurrencyTotals(["total", "discount", "paid"]);
  }

  return {
    total: formatOptionalCurrency(sumCurrencyField(items, "currentValue")),
    discount: formatOptionalCurrency(sumCurrencyField(items, "auditedValue")),
    paid: formatOptionalCurrency(sumCurrencyField(items, "finalValue")),
  };
}

export function formatItemCurrency(value) {
  return formatOptionalCurrency(value);
}

export function getGuideStatusClass(status) {
  const normalizedStatus = String(status ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (normalizedStatus.startsWith("analise concluida")) return "authorized";
  if (normalizedStatus.startsWith("pendente")) return "in-analysis";
  if (normalizedStatus.startsWith("impede")) return "denied";
  return "unknown";
}

function uniqueGuideItems(items) {
  const seenIds = new Set();
  return items.filter((item) => {
    const id = item.id;
    if (!id || seenIds.has(id)) return !id;
    seenIds.add(id);
    return true;
  });
}
