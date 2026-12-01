import { useState } from "react";

import { getBillingItemSelectionKey } from "./billingItemSelectionContext";

export function useBulkBillingItemSelection(auditNumber) {
  const [selection, setSelection] = useState({ auditNumber, items: {} });
  const selectedItems = selection.auditNumber === auditNumber ? selection.items : {};
  const selectedItemList = Object.values(selectedItems);
  const itemsToDiscount = selectedItemList.filter(
    (item) => (Number(item.billedQuantity) || 0) > (Number(item.discountedItemQuantity) || 0),
  );
  const itemsToRevert = selectedItemList.filter(
    (item) => (Number(item.discountedItemQuantity) || 0) > 0,
  );

  function toggleItem(item, accountNumber) {
    const key = getBillingItemSelectionKey(item, accountNumber);
    setSelection((current) => {
      const currentItems = current.auditNumber === auditNumber ? current.items : {};
      if (currentItems[key]) {
        const next = { ...currentItems };
        delete next[key];
        return { auditNumber, items: next };
      }
      return {
        auditNumber,
        items: {
          ...currentItems,
          [key]: { ...item, accountNumber: item.accountNumber ?? accountNumber },
        },
      };
    });
  }

  function toggleItems(items, accountNumber) {
    const selectableItems = items
      .filter((item) => item?.id && (Number(item.billedQuantity) || 0) > 0)
      .map((item) => ({ ...item, accountNumber: item.accountNumber ?? accountNumber }));
    if (!selectableItems.length) return;

    setSelection((current) => {
      const currentItems = current.auditNumber === auditNumber ? current.items : {};
      const keys = selectableItems.map((item) =>
        getBillingItemSelectionKey(item, item.accountNumber),
      );
      const allSelected = keys.every((key) => currentItems[key]);
      const next = { ...currentItems };
      if (allSelected) {
        keys.forEach((key) => delete next[key]);
      } else {
        selectableItems.forEach((item, index) => {
          next[keys[index]] = item;
        });
      }
      return { auditNumber, items: next };
    });
  }

  function unselectItem(item) {
    if (!item) return;
    const key = getBillingItemSelectionKey(item, item.accountNumber);
    setSelection((current) => {
      if (current.auditNumber !== auditNumber || !current.items[key]) return current;
      const next = { ...current.items };
      delete next[key];
      return { auditNumber, items: next };
    });
  }

  function unselectItems(items) {
    const keys = new Set(items.map((item) => getBillingItemSelectionKey(item, item.accountNumber)));
    setSelection((current) => {
      if (current.auditNumber !== auditNumber) return current;
      const next = Object.fromEntries(
        Object.entries(current.items).filter(([key]) => !keys.has(key)),
      );
      return { auditNumber, items: next };
    });
  }

  function clearSelection() {
    setSelection({ auditNumber, items: {} });
  }

  return {
    selectedItems,
    itemsToDiscount,
    itemsToRevert,
    toggleItem,
    toggleItems,
    unselectItem,
    unselectItems,
    clearSelection,
  };
}
