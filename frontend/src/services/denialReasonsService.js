const API_URL = "http://localhost:5174";

function getConnection() {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  return connection;
}

async function request(path, options) {
  const response = await fetch(`${API_URL}${path}`, { credentials: "include", ...options });

  if (!response.ok) {
    throw new Error("Erro ao processar motivos de glosa");
  }

  return response.json();
}

export function getDenialReasons() {
  const params = new URLSearchParams({ connection: getConnection() });
  return request(`/audits/denial-reasons?${params}`);
}

export function getAvailableDenialReasons() {
  const params = new URLSearchParams({
    connection: getConnection(),
    active_only: "true",
    described_only: "true",
  });
  return request(`/audits/denial-reasons?${params}`);
}

export function syncTasyDenialReasons() {
  const params = new URLSearchParams({ connection: getConnection() });
  return request(`/audits/denial-reasons/sync-tasy?${params}`, { method: "POST" });
}

export function updateDenialReason(nrSequencia, reason) {
  const params = new URLSearchParams({ connection: getConnection() });
  return request(`/audits/denial-reasons/${nrSequencia}?${params}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(reason),
  });
}
