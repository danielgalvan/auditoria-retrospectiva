import { API_URL, getSessionConnection } from "../common/apiConfig";

function connectionQuery() {
  return `connection=${encodeURIComponent(getSessionConnection())}`;
}

async function requestJson(path) {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const error = new Error(body.detail || "Não foi possível consultar os Protocolos.");
    error.status = response.status;
    throw error;
  }
  return response.json();
}

export function getAuditOccurrenceProtocols() {
  return requestJson(`/audits/occurrence-protocol-items?${connectionQuery()}`);
}

export function getOccurrenceProtocolDuplicates(sequence) {
  return requestJson(
    `/audits/occurrence-protocol-items/${sequence}/duplicates?${connectionQuery()}`,
  );
}

export async function getOccurrenceProtocolAttachmentContent(
  occurrenceSequence,
  attachmentSequence,
) {
  const response = await fetch(
    `${API_URL}/audits/occurrence-protocol-items/${occurrenceSequence}/attachments/${attachmentSequence}/content?${connectionQuery()}`,
    { credentials: "include", cache: "no-store" },
  );
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const error = new Error(body.detail || "Não foi possível visualizar o anexo.");
    error.status = response.status;
    throw error;
  }
  return response.blob();
}

export async function downloadOccurrenceProtocolAttachment(occurrenceSequence, attachmentSequence) {
  const response = await fetch(
    `${API_URL}/audits/occurrence-protocol-items/${occurrenceSequence}/attachments/${attachmentSequence}/download?${connectionQuery()}`,
    { credentials: "include", cache: "no-store" },
  );
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const error = new Error(body.detail || "Não foi possível baixar o anexo.");
    error.status = response.status;
    throw error;
  }
  return response.blob();
}
