import { requestJson } from "../../common/apiRequest.js";
import { API_URL, getSessionConnection } from "../../common/apiConfig";

function connectionQuery() {
  return `connection=${encodeURIComponent(getSessionConnection())}`;
}

function request(path, options = {}) {
  return requestJson(path, options, "Não foi possível concluir a operação.");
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

function attachmentFormData({ file, displayName, attachedAt }) {
  const body = new FormData();
  if (file) body.append("file", file);
  if (displayName !== undefined) body.append("display_name", displayName);
  if (attachedAt !== undefined) body.append("attached_at", attachedAt);
  return body;
}

export function addOccurrenceAttachment(occurrenceSequence, attachment) {
  return request(`/occurrence-catalogs/${occurrenceSequence}/attachments?${connectionQuery()}`, {
    method: "POST",
    body: attachmentFormData(attachment),
  });
}

export function updateOccurrenceAttachment(occurrenceSequence, attachmentSequence, attachment) {
  return request(
    `/occurrence-catalogs/${occurrenceSequence}/attachments/${attachmentSequence}?${connectionQuery()}`,
    { method: "PUT", body: attachmentFormData(attachment) },
  );
}

export function deleteOccurrenceAttachment(occurrenceSequence, attachmentSequence) {
  return request(
    `/occurrence-catalogs/${occurrenceSequence}/attachments/${attachmentSequence}?${connectionQuery()}`,
    { method: "DELETE" },
  );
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
