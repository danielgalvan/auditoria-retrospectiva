import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getAuditOccurrences(auditNumber, accountNumber, itemContext = {}) {
  const connection = getSessionConnection();

  const parameters = new URLSearchParams({
    connection,
    nr_seq_conta: accountNumber,
  });
  const mappings = {
    procedureAccountId: "nr_seq_conta_proc",
    materialAccountId: "nr_seq_conta_mat",
    procedureParticipantId: "nr_seq_proc_partic",
  };
  Object.entries(mappings).forEach(([property, parameter]) => {
    if (itemContext[property]) parameters.set(parameter, itemContext[property]);
  });
  const response = await fetch(`${API_URL}/audits/${auditNumber}/occurrences?${parameters}`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error("Não foi possível carregar as ocorrências");
  return response.json();
}

export async function getAuditOccurrenceObservation(
  auditNumber,
  accountNumber,
  occurrenceId,
  itemContext = {},
) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection, nr_seq_conta: accountNumber });
  const mappings = {
    procedureAccountId: "nr_seq_conta_proc",
    materialAccountId: "nr_seq_conta_mat",
    procedureParticipantId: "nr_seq_proc_partic",
  };
  Object.entries(mappings).forEach(([property, parameter]) => {
    if (itemContext[property]) parameters.set(parameter, itemContext[property]);
  });
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/occurrences/${occurrenceId}/observation?${parameters}`,
    { credentials: "include" },
  );
  if (!response.ok) {
    throw new Error("Não foi possível carregar os detalhes da glosa/ocorrência.");
  }
  return response.json();
}

export async function updateAuditOccurrenceStatus(
  auditNumber,
  accountNumber,
  occurrenceId,
  active,
) {
  const connection = getSessionConnection();

  const parameters = new URLSearchParams({ connection, nr_seq_conta: accountNumber });
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/occurrences/${occurrenceId}?${parameters}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ active }),
    },
  );
  if (!response.ok) throw new Error("Não foi possível atualizar a ocorrência");
  return response.json();
}

export async function glossAuditOccurrence(
  auditNumber,
  accountNumber,
  occurrenceId,
  { reason, opinion, itemContext = {} },
) {
  const connection = getSessionConnection();

  const parameters = new URLSearchParams({ connection, nr_seq_conta: accountNumber });
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/occurrences/${occurrenceId}/gloss?${parameters}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        nr_seq_mot_liberacao: Number(reason),
        ds_parecer: opinion,
        nr_seq_conta_proc: itemContext.procedureAccountId || null,
        nr_seq_conta_mat: itemContext.materialAccountId || null,
        nr_seq_proc_partic: itemContext.procedureParticipantId || null,
      }),
    },
  );
  if (!response.ok) throw new Error("Não foi possível aplicar a glosa da ocorrência");
  return response.json();
}

export async function releaseAuditOccurrence(
  auditNumber,
  accountNumber,
  occurrenceId,
  { reason, opinion, transactionId, itemContext = {} },
) {
  const connection = getSessionConnection();

  const parameters = new URLSearchParams({ connection, nr_seq_conta: accountNumber });
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/occurrences/${occurrenceId}/release?${parameters}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        nr_seq_mot_liberacao: Number(reason),
        ds_parecer: opinion,
        nr_id_transacao: Number(transactionId),
        nr_seq_conta_proc: itemContext.procedureAccountId || null,
        nr_seq_conta_mat: itemContext.materialAccountId || null,
        nr_seq_proc_partic: itemContext.procedureParticipantId || null,
      }),
    },
  );
  if (!response.ok) throw new Error("Não foi possível liberar o item");
  return response.json();
}
