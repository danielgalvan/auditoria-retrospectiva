const BILLING_ITEM_QUERY_PARAMETERS = {
  procedureAccountId: "nr_seq_conta_proc",
  materialAccountId: "nr_seq_conta_mat",
  procedureParticipantId: "nr_seq_proc_partic",
};

const BILLING_ITEM_REFERENCE_PRIORITY = [
  "procedureParticipantId",
  "materialAccountId",
  "procedureAccountId",
];

export function appendBillingItemContext(parameters, itemContext = {}) {
  Object.entries(BILLING_ITEM_QUERY_PARAMETERS).forEach(([property, parameter]) => {
    if (itemContext[property]) parameters.set(parameter, itemContext[property]);
  });
  return parameters;
}

export function getBillingItemReference(itemContext = {}) {
  const property = BILLING_ITEM_REFERENCE_PRIORITY.find((key) => itemContext[key]);
  return property ? [BILLING_ITEM_QUERY_PARAMETERS[property], itemContext[property]] : null;
}
