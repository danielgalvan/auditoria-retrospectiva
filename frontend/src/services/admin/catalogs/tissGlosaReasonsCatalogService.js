import { API_URL, getSessionConnection } from "../../common/apiConfig";

async function request(path, options) {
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

function catalogPath() {
  const query = new URLSearchParams({ connection: getSessionConnection() });
  return `/tiss-glosa-reasons?${query.toString()}`;
}

export function getTissGlosaReasonCatalog() {
  return request(catalogPath());
}

export function updateTissGlosaReasonsBulk(reasonSequences, enabled) {
  const query = new URLSearchParams({ connection: getSessionConnection() });
  return request(`/tiss-glosa-reasons/bulk?${query.toString()}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reason_sequences: reasonSequences, enabled }),
  });
}

export function updateTissGlosaReasonsOpinionBulk(reasonSequences, requiresOpinion) {
  const query = new URLSearchParams({ connection: getSessionConnection() });
  return request(`/tiss-glosa-reasons/bulk?${query.toString()}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reason_sequences: reasonSequences, requires_opinion: requiresOpinion }),
  });
}
