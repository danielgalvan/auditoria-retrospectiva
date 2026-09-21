import { API_URL } from "./apiConfig";

export async function getAuditOccurrences(auditNumber, accountNumber, itemContext = {}) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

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

export async function updateAuditOccurrenceStatus(
  auditNumber,
  accountNumber,
  occurrenceId,
  active,
) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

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
