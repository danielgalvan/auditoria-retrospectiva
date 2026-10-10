import { API_URL, getSessionConnection } from "../common/apiConfig";

function getConnection() {
  return getSessionConnection();
}

async function throwResponseError(response, fallbackMessage) {
  let detail = "";
  try {
    const body = await response.json();
    detail = body.detail || body.message || "";
  } catch {
    // A resposta pode ser um arquivo ou estar vazia.
  }
  const error = new Error(detail || fallbackMessage);
  error.status = response.status;
  throw error;
}

export async function getAuditAttachments(auditNumber) {
  const parameters = new URLSearchParams({ connection: getConnection() });
  const response = await fetch(`${API_URL}/audits/${auditNumber}/attachments?${parameters}`, {
    credentials: "include",
  });
  if (!response.ok) {
    await throwResponseError(response, "Não foi possível consultar os anexos");
  }
  return response.json();
}

export async function getAccountAttachments(auditNumber) {
  const parameters = new URLSearchParams({ connection: getConnection() });
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/account-attachments?${parameters}`,
    { credentials: "include" },
  );
  if (!response.ok) {
    await throwResponseError(response, "Não foi possível consultar os anexos das contas");
  }
  return response.json();
}

export async function getAuditAttachmentContent(auditNumber, attachmentSequence) {
  const response = await fetch(getAuditAttachmentContentUrl(auditNumber, attachmentSequence), {
    credentials: "include",
  });
  if (!response.ok) {
    await throwResponseError(response, "Não foi possível visualizar o anexo");
  }
  return response.blob();
}

export async function getAccountAttachmentContent(auditNumber, attachmentSequence) {
  const response = await fetch(getAccountAttachmentContentUrl(auditNumber, attachmentSequence), {
    credentials: "include",
  });
  if (!response.ok) {
    await throwResponseError(response, "Não foi possível visualizar o anexo da conta");
  }
  return response.blob();
}

export async function deleteAuditAttachment(auditNumber, attachmentSequence) {
  const parameters = new URLSearchParams({ connection: getConnection() });
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/attachments/${attachmentSequence}?${parameters}`,
    { method: "DELETE", credentials: "include" },
  );
  if (!response.ok) {
    await throwResponseError(response, "Não foi possível excluir o anexo");
  }
  return response.json();
}

export async function addAuditAttachment(auditNumber, file) {
  const parameters = new URLSearchParams({ connection: getConnection() });
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch(`${API_URL}/audits/${auditNumber}/attachments?${parameters}`, {
    method: "POST",
    body: formData,
    credentials: "include",
  });
  if (!response.ok) {
    await throwResponseError(response, "Não foi possível adicionar o anexo");
  }
  return response.json();
}

export function getAuditAttachmentContentUrl(auditNumber, attachmentSequence) {
  const parameters = new URLSearchParams({ connection: getConnection() });
  return `${API_URL}/audits/${auditNumber}/attachments/${attachmentSequence}/content?${parameters}`;
}

export function getAccountAttachmentContentUrl(auditNumber, attachmentSequence) {
  const parameters = new URLSearchParams({ connection: getConnection() });
  return `${API_URL}/audits/${auditNumber}/account-attachments/${attachmentSequence}/content?${parameters}`;
}

export function getAuditAttachmentDownloadUrl(auditNumber, attachmentSequence) {
  const parameters = new URLSearchParams({ connection: getConnection() });
  return `${API_URL}/audits/${auditNumber}/attachments/${attachmentSequence}/download?${parameters}`;
}

export function getAccountAttachmentDownloadUrl(auditNumber, attachmentSequence) {
  const parameters = new URLSearchParams({ connection: getConnection() });
  return `${API_URL}/audits/${auditNumber}/account-attachments/${attachmentSequence}/download?${parameters}`;
}
