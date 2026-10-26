export function getAdvanceAuditItemQuantities(item = {}) {
  const requested = Number(item.requestedQuantity) || 0;
  const authorized = Number(item.authorizedQuantity) || 0;
  const outstanding = Math.max(0, requested - authorized);
  const hasDecision = Boolean(item.releasedAt);

  return {
    requested,
    authorized,
    discounted: hasDecision ? outstanding : 0,
    pending: hasDecision ? 0 : outstanding,
    hasDecision,
  };
}

export function sumAdvanceAuditItemQuantities(items = []) {
  return items.reduce(
    (totals, item) => {
      const quantities = getAdvanceAuditItemQuantities(item);
      totals.requested += quantities.requested;
      totals.discounted += quantities.discounted;
      totals.authorized += quantities.authorized;
      totals.pending += quantities.pending;
      return totals;
    },
    { requested: 0, discounted: 0, authorized: 0, pending: 0 },
  );
}
