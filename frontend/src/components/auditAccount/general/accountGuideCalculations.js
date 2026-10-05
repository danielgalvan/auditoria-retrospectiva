import { getBillingItemAnalysisStatus } from "../../auditDetail/billingItems/billingItemAnalysisStatus";
import {
  formatOptionalCurrency,
  hasCompleteCurrencyValues,
  sumCurrencyField,
  unavailableCurrencyTotals,
} from "../../../utils/billingTotals";

export function buildGuideDefinitions(items) {
  const accountsByNumber = new Map();

  items.forEach((item) => {
    const number = item.accountNumber || item.number || item.guideNumber;
    if (!number) return;

    if (!accountsByNumber.has(number)) {
      accountsByNumber.set(number, {
        number,
        groupLabel: "Conta",
        label: item.accountLabel || "",
        providers: item.providers || [],
        guideNumbers: item.guideNumbers || [],
        status:
          item.accountStatus ||
          item.guideStatus ||
          getBillingItemAnalysisStatus(item.status)?.label ||
          "Status não informado",
        items: uniqueGuideItems(item.guideItems || []),
      });
      return;
    }

    const account = accountsByNumber.get(number);
    account.items = uniqueGuideItems([...account.items, ...(item.guideItems || [])]);
    account.guideNumbers = [...new Set([...account.guideNumbers, ...(item.guideNumbers || [])])];
    account.providers = [...account.providers, ...(item.providers || [])];
  });

  return [...accountsByNumber.values()];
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
