import { BILLING_ITEM_COLUMNS } from "../billingItemColumns";

const textCollator = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });

export function sortBillingItems(items, columnId, direction) {
  const column = BILLING_ITEM_COLUMNS.find(({ id }) => id === columnId);
  if (!column || !["asc", "desc"].includes(direction)) return items;

  const directionMultiplier = direction === "desc" ? -1 : 1;
  return items
    .map((item, index) => ({ item, index }))
    .sort((left, right) => {
      const leftValue = getSortValue(left.item, column);
      const rightValue = getSortValue(right.item, column);
      if (leftValue == null || rightValue == null) {
        if (leftValue == null && rightValue == null) return left.index - right.index;
        return leftValue == null ? 1 : -1;
      }

      const result = compareValues(leftValue, rightValue, column.sortType);
      return result === 0 ? left.index - right.index : result * directionMultiplier;
    })
    .map(({ item }) => item);
}

function getSortValue(item, column) {
  const value = item[column.accessor];
  if (value == null || value === "" || value === "—") return null;

  if (column.sortType === "currency") {
    const parsed = parseCurrency(value);
    if (parsed !== null) return parsed;
  }

  if (column.sortType === "numeric" && typeof value === "number") return value;
  return String(value).trim();
}

function compareValues(left, right, sortType) {
  if (typeof left === "number" && typeof right === "number") return left - right;
  if (sortType === "numeric") {
    const leftNumber = Number(left);
    const rightNumber = Number(right);
    if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber)) {
      return leftNumber - rightNumber;
    }
  }
  return textCollator.compare(String(left), String(right));
}

function parseCurrency(value) {
  if (typeof value === "number") return value;

  let normalized = String(value)
    .trim()
    .replace(/[^\d,.-]/g, "");
  if (normalized.includes(",")) {
    normalized = normalized.replace(/\./g, "").replace(",", ".");
  }

  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : null;
}
