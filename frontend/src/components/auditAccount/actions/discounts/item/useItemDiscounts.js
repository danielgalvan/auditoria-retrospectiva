import { useState } from "react";

import { formatCurrency, parseCurrency } from "../../../../../utils/currency";

export function useItemDiscounts(isReadOnly) {
  const [itemDiscounts, setItemDiscounts] = useState({});
  const [selectedDiscountItem, setSelectedDiscountItem] = useState(null);
  const [isTotalDiscounted, setIsTotalDiscounted] = useState(false);
  const [totalDiscountDetails, setTotalDiscountDetails] = useState(null);

  function createDiscount(item, discountedQuantity, details, previous) {
    const historyEntry = {
      action: "Glosa aplicada/ajustada",
      date: new Date().toLocaleString("pt-BR"),
      quantity: discountedQuantity,
      value: formatCurrency(
        discountedQuantity * parseCurrency(item.unitValue ?? item.currentValue),
      ),
      ...details,
    };

    return {
      ...details,
      discountedQuantity,
      history: [...(previous?.history || []), historyEntry],
    };
  }

  function createReversal(previous) {
    return {
      ...previous,
      discountedQuantity: 0,
      history: [
        ...(previous?.history || []),
        {
          action: "Glosa revertida",
          date: new Date().toLocaleString("pt-BR"),
          quantity: 0,
          value: formatCurrency(0),
          reasonDescription: previous?.reasonDescription,
          tissReasonCode: previous?.tissReasonCode,
          tissReasonDescription: previous?.tissReasonDescription,
          notes: previous?.notes,
        },
      ],
    };
  }

  function handleItemDiscount({ discountedQuantity, ...details }) {
    if (isReadOnly || !selectedDiscountItem) return;
    setItemDiscounts((current) => ({
      ...current,
      [selectedDiscountItem.id]: createDiscount(
        selectedDiscountItem,
        discountedQuantity,
        details,
        current[selectedDiscountItem.id],
      ),
    }));
    setSelectedDiscountItem(null);
  }

  function handleBulkItemDiscount(items, details) {
    if (isReadOnly || !items.length) return;
    setItemDiscounts((current) => {
      const next = { ...current };
      items.forEach((item) => {
        const discountedQuantity = Number(item.billedQuantity) || 0;
        if (!item.id || discountedQuantity <= 0) return;
        next[item.id] = createDiscount(item, discountedQuantity, details, current[item.id]);
      });
      return next;
    });
  }

  function handleBulkItemReversal(items) {
    if (isReadOnly || !items.length) return;
    setItemDiscounts((current) => {
      const next = { ...current };
      items.forEach((item) => {
        if (!item.id) return;
        next[item.id] = createReversal(current[item.id]);
      });
      return next;
    });
  }

  function handleItemAction(item) {
    if (isReadOnly) return;
    if (!item.revertDiscount) {
      setSelectedDiscountItem(item);
      return;
    }

    setItemDiscounts((current) => {
      const previous = current[item.id];
      return {
        ...current,
        [item.id]: createReversal(previous),
      };
    });
  }

  return {
    handleItemAction,
    handleItemDiscount,
    handleBulkItemDiscount,
    handleBulkItemReversal,
    isTotalDiscounted,
    itemDiscounts,
    selectedDiscountItem,
    setSelectedDiscountItem,
    totalDiscountDetails,
    applyTotalDiscount: (details) => {
      if (isReadOnly) return;
      setTotalDiscountDetails(details);
      setIsTotalDiscounted(true);
    },
    revertTotalDiscount: () => {
      if (isReadOnly) return;
      setTotalDiscountDetails(null);
      setIsTotalDiscounted(false);
    },
  };
}
