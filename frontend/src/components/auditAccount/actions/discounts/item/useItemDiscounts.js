import { useState } from "react";

import { formatCurrency, parseCurrency } from "../../../../../utils/currency";

export function useItemDiscounts(isReadOnly) {
  const [itemDiscounts, setItemDiscounts] = useState({});
  const [selectedDiscountItem, setSelectedDiscountItem] = useState(null);
  const [isTotalDiscounted, setIsTotalDiscounted] = useState(false);
  const [totalDiscountDetails, setTotalDiscountDetails] = useState(null);

  function handleItemDiscount({ discountedQuantity, ...details }) {
    if (isReadOnly || !selectedDiscountItem) return;
    const previous = itemDiscounts[selectedDiscountItem.id];
    const historyEntry = {
      action: "Glosa aplicada/ajustada",
      date: new Date().toLocaleString("pt-BR"),
      quantity: discountedQuantity,
      value: formatCurrency(discountedQuantity * parseCurrency(selectedDiscountItem.unitValue)),
      ...details,
    };

    setItemDiscounts((current) => ({
      ...current,
      [selectedDiscountItem.id]: {
        ...details,
        discountedQuantity,
        history: [...(previous?.history || []), historyEntry],
      },
    }));
    setSelectedDiscountItem(null);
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
        [item.id]: {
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
              notes: previous?.notes,
            },
          ],
        },
      };
    });
  }

  return {
    handleItemAction,
    handleItemDiscount,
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
