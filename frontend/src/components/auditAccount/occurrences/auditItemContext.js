export function getAuditItemContext(item) {
  if (item?.procedureParticipantId) {
    return { procedureParticipantId: item.procedureParticipantId };
  }
  if (item?.materialAccountId) return { materialAccountId: item.materialAccountId };
  if (item?.procedureAccountId) return { procedureAccountId: item.procedureAccountId };
  return {};
}
