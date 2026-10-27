import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getAuditItemOpinions(auditNumber, itemContext = {}) {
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
    throw new Error("Não foi possível identificar o item para consultar os pareceres.");
  }

  parameters.set(itemReference[0], itemReference[1]);
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/billing-items/opinions?${parameters}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Não foi possível carregar os pareceres do item.");
  return response.json();
}

export async function getAuditAccountOpinions(auditNumber, accountNumber) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/accounts/${accountNumber}/opinions?${parameters}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Não foi possível carregar os pareceres da conta.");
  return response.json();
}
