import { applyItemDiscounts } from "../../../../utils/itemDiscounts";

export function getBillingItemsForDecision(items, itemDiscounts) {
  return applyItemDiscounts(items, itemDiscounts)
    .filter(
      (item) =>
        item.id &&
        (item.procedureAccountId || item.materialAccountId || item.procedureParticipantId),
    )
    .map((item) => {
      const isHonorariaParticipant =
        Boolean(item.isHonorariaParticipant) || Boolean(item.procedureParticipantId);
      return {
        ...item,
        isHonorariaParticipant,
        workItemId: item.workItemId ?? item.id,
        billedQuantity: isHonorariaParticipant ? 1 : Number(item.billedQuantity) || 0,
      };
    });
}
