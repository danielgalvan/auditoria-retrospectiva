import { API_URL, getSessionConnection } from "../../common/apiConfig";

function connectionQuery() {
  return `connection=${encodeURIComponent(getSessionConnection())}`;
}

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    ...options,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const error = new Error(body.detail || "Não foi possível concluir a operação.");
    error.status = response.status;
    throw error;
  }

  return response.json();
}

async function requestFile(url) {
  const response = await fetch(url, {
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const error = new Error(body.detail || "Não foi possível visualizar o anexo.");
    error.status = response.status;
    throw error;
  }

  return response.blob();
}

export function getOccurrenceAttachments(occurrenceSequence) {
  return request(`/occurrence-catalogs/${occurrenceSequence}/attachments?${connectionQuery()}`, {
    cache: "no-store",
  });
}

export function getOccurrenceAttachmentContentUrl(occurrenceSequence, attachmentSequence) {
  return `${API_URL}/occurrence-catalogs/${occurrenceSequence}/attachments/${attachmentSequence}/content?${connectionQuery()}`;
}

export function getOccurrenceAttachmentContent(occurrenceSequence, attachmentSequence) {
  return requestFile(getOccurrenceAttachmentContentUrl(occurrenceSequence, attachmentSequence));
}

export function getOccurrenceAttachmentDownloadUrl(occurrenceSequence, attachmentSequence) {
  return `${API_URL}/occurrence-catalogs/${occurrenceSequence}/attachments/${attachmentSequence}/download?${connectionQuery()}`;
}
