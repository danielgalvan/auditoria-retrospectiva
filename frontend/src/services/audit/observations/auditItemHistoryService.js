import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getAuditItemHistory(auditNumber, itemContext = {}) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });
  const itemReference = itemContext.procedureParticipantId
    ? ["nr_seq_proc_partic", itemContext.procedureParticipantId]
    : itemContext.materialAccountId
      ? ["nr_seq_conta_mat", itemContext.materialAccountId]
      : itemContext.procedureAccountId
        ? ["nr_seq_conta_proc", itemContext.procedureAccountId]
        : null;

  if (!itemReference) {
    throw new Error("Não foi possível identificar o item para consultar o histórico.");
  }

  parameters.set(itemReference[0], itemReference[1]);
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/billing-items/history?${parameters}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Não foi possível carregar o histórico do item.");
  return response.json();
}
