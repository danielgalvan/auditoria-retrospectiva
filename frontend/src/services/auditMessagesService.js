import { API_URL } from "./apiConfig";

function getConnection() {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");
  return connection;
}

export async function getAuditMessages(auditNumber, accountNumber, onlySelectedAccount, direction) {
  const params = new URLSearchParams({
    connection: getConnection(),
    nr_seq_conta: String(accountNumber),
    only_selected_account: String(onlySelectedAccount),
    direction,
  });
  const url = API_URL + "/audits/" + auditNumber + "/messages?" + params;
  const response = await fetch(url, { credentials: "include" });
  if (!response.ok) throw new Error("Erro ao buscar mensagens da auditoria");
  return response.json();
}
