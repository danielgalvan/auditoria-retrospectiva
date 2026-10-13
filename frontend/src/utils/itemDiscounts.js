import { parseCurrency } from "./currency";

export function applyItemDiscounts(items, itemDiscounts = {}) {
  return items.map((item) => {
    const discount = itemDiscounts[item.id];
    if (!discount) return item;

    const discountedQuantity = discount.discountedQuantity || 0;
    const billedQuantity = Number(item.billedQuantity) || 0;
    const currentValue = parseCurrency(item.currentValue);
    const unitValue = parseCurrency(item.unitValue ?? item.currentValue);
    const discountValue = discountedQuantity * unitValue;
    return {
      ...item,
      discountedItemQuantity: discountedQuantity,
      auditedValue: discountValue,
      finalQuantity: Math.max(0, billedQuantity - discountedQuantity),
      finalValue: Math.max(0, currentValue - discountValue),
      summaryBilledQuantity: billedQuantity,
      summaryDiscountedQuantity: discountedQuantity,
      summaryAuthorizedQuantity: Math.max(0, billedQuantity - discountedQuantity),
      discountReason: discount.reason,
      discountNotes: discount.notes,
      tissReasonSequence: discount.tissReasonSequence,
      tissReasonCode: discount.tissReasonCode,
      tissReasonDescription: discount.tissReasonDescription,
      history: discount.history,
    };
  });
}
