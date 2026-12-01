import { requestBlob, createJsonRequester } from "../../common/apiRequest.js";
import { API_URL, getSessionConnectionQuery } from "../../common/apiConfig";

const request = createJsonRequester("Não foi possível concluir a operação.");

async function requestFile(url) {
  return requestBlob(url, { cache: "no-store" }, "Não foi possível visualizar o anexo.");
}

export function getOccurrenceAttachments(occurrenceSequence) {
  return request(
    `/occurrence-catalogs/${occurrenceSequence}/attachments?${getSessionConnectionQuery()}`,
    {
      cache: "no-store",
    },
  );
}

function attachmentFormData({ file, displayName, attachedAt }) {
  const body = new FormData();
  if (file) body.append("file", file);
  if (displayName !== undefined) body.append("display_name", displayName);
  if (attachedAt !== undefined) body.append("attached_at", attachedAt);
  return body;
}

export function addOccurrenceAttachment(occurrenceSequence, attachment) {
  return request(
    `/occurrence-catalogs/${occurrenceSequence}/attachments?${getSessionConnectionQuery()}`,
    {
      method: "POST",
      body: attachmentFormData(attachment),
    },
  );
}

export function updateOccurrenceAttachment(occurrenceSequence, attachmentSequence, attachment) {
  return request(
    `/occurrence-catalogs/${occurrenceSequence}/attachments/${attachmentSequence}?${getSessionConnectionQuery()}`,
    { method: "PUT", body: attachmentFormData(attachment) },
  );
}

export function deleteOccurrenceAttachment(occurrenceSequence, attachmentSequence) {
  return request(
    `/occurrence-catalogs/${occurrenceSequence}/attachments/${attachmentSequence}?${getSessionConnectionQuery()}`,
    { method: "DELETE" },
  );
}

export function getOccurrenceAttachmentContentUrl(occurrenceSequence, attachmentSequence) {
  return `${API_URL}/occurrence-catalogs/${occurrenceSequence}/attachments/${attachmentSequence}/content?${getSessionConnectionQuery()}`;
}

export function getOccurrenceAttachmentContent(occurrenceSequence, attachmentSequence) {
  return requestFile(getOccurrenceAttachmentContentUrl(occurrenceSequence, attachmentSequence));
}

export function getOccurrenceAttachmentDownloadUrl(occurrenceSequence, attachmentSequence) {
  return `${API_URL}/occurrence-catalogs/${occurrenceSequence}/attachments/${attachmentSequence}/download?${getSessionConnectionQuery()}`;
}
