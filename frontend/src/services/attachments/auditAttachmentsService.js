import { API_URL, getSessionConnectionQuery } from "../common/apiConfig";
import { requestBlob, requestJson } from "../common/apiRequest.js";

export function getAuditAttachments(auditNumber) {
  return requestJson(
    `${API_URL}/audits/${auditNumber}/attachments?${getSessionConnectionQuery()}`,
    {},
    "Não foi possível consultar os anexos",
  );
}

export function getAccountAttachments(auditNumber) {
  return requestJson(
    `${API_URL}/audits/${auditNumber}/account-attachments?${getSessionConnectionQuery()}`,
    {},
    "Não foi possível consultar os anexos das contas",
  );
}

export function getAuditAttachmentContent(auditNumber, attachmentSequence) {
  return requestBlob(
    getAuditAttachmentContentUrl(auditNumber, attachmentSequence),
    {},
    "Não foi possível visualizar o anexo",
  );
}

export function getAccountAttachmentContent(auditNumber, attachmentSequence) {
  return requestBlob(
    getAccountAttachmentContentUrl(auditNumber, attachmentSequence),
    {},
    "Não foi possível visualizar o anexo da conta",
  );
}

export function deleteAuditAttachment(auditNumber, attachmentSequence) {
  return requestJson(
    `${API_URL}/audits/${auditNumber}/attachments/${attachmentSequence}?${getSessionConnectionQuery()}`,
    { method: "DELETE" },
    "Não foi possível excluir o anexo",
  );
}

export function addAuditAttachment(auditNumber, file) {
  const body = new FormData();
  body.append("file", file);
  return requestJson(
    `${API_URL}/audits/${auditNumber}/attachments?${getSessionConnectionQuery()}`,
    { method: "POST", body },
    "Não foi possível adicionar o anexo",
  );
}

export function getAuditAttachmentContentUrl(auditNumber, attachmentSequence) {
  return `${API_URL}/audits/${auditNumber}/attachments/${attachmentSequence}/content?${getSessionConnectionQuery()}`;
}

export function getAccountAttachmentContentUrl(auditNumber, attachmentSequence) {
  return `${API_URL}/audits/${auditNumber}/account-attachments/${attachmentSequence}/content?${getSessionConnectionQuery()}`;
}

export function getAuditAttachmentDownloadUrl(auditNumber, attachmentSequence) {
  return `${API_URL}/audits/${auditNumber}/attachments/${attachmentSequence}/download?${getSessionConnectionQuery()}`;
}

export function getAccountAttachmentDownloadUrl(auditNumber, attachmentSequence) {
  return `${API_URL}/audits/${auditNumber}/account-attachments/${attachmentSequence}/download?${getSessionConnectionQuery()}`;
}
