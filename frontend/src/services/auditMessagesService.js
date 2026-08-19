const API_URL = "http://localhost:5174";

function getConnection() {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");
  return connection;
}

export async function getAuditMessages(auditNumber) {
  const url = API_URL + "/audits/" + auditNumber + "/messages?connection=" + encodeURIComponent(getConnection());
  const response = await fetch(url, { credentials: "include" });
  if (!response.ok) throw new Error("Erro ao buscar mensagens da auditoria");
  return response.json();
}

export async function createAuditMessage(auditNumber, text, author) {
  const url = API_URL + "/audits/" + auditNumber + "/messages?connection=" + encodeURIComponent(getConnection());
  const response = await fetch(url, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, author }),
  });
  if (!response.ok) throw new Error("Erro ao enviar mensagem");
  return response.json();
}
