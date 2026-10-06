import { API_URL, getSessionConnection } from "./apiConfig";

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    ...options,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Não foi possível concluir a operação.");
  }

  return response.json();
}

function connectionQuery() {
  return `connection=${encodeURIComponent(getSessionConnection())}`;
}

export function getInterchangeDoctorCatalog() {
  return request(`/interchange-doctors?${connectionQuery()}`);
}

export function setInterchangeDoctorActive(memberSequence, active) {
  return request(`/interchange-doctors/${memberSequence}?${connectionQuery()}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ active }),
  });
}
