export function getBillingItemGlosaContext(item) {
  return {
    account_number: Number(item.accountNumber),
    procedure_account_id: item.procedureAccountId ? Number(item.procedureAccountId) : null,
    material_account_id: item.materialAccountId ? Number(item.materialAccountId) : null,
    procedure_participant_id: item.procedureParticipantId
      ? Number(item.procedureParticipantId)
      : null,
  };
}
