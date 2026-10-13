import { createContext } from "react";

export const BillingItemSelectionContext = createContext({
  hasSelection: false,
  isSelected: () => false,
  toggleItem: () => {},
});

export function getBillingItemSelectionKey(item, accountNumber) {
  const accountId = item.accountNumber ?? accountNumber ?? "";
  const itemId = item.id ?? item.number ?? "";
  return `${accountId}:${itemId}`;
}

export function canSelectBillingItem(item, isReadOnly, isTotalDiscounted) {
  const billedQuantity = Number(item.billedQuantity) || 0;
  return Boolean(item.id) && !isReadOnly && !isTotalDiscounted && billedQuantity > 0;
}
