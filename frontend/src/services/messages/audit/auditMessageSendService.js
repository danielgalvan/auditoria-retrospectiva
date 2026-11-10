import { API_URL, getSessionConnectionQuery } from "../../common/apiConfig";
import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";

function requestSentMessage(path, method, payload, fallbackMessage) {
  const connection = getSessionConnectionQuery();
  const options = payload === undefined ? { method } : jsonRequestOptions(method, payload);
  return requestJson(`${API_URL}${path}?${connection}`, options, fallbackMessage);
}

export function deleteAuditMessageSend(auditNumber, sequence) {
  return requestSentMessage(
    `/audits/${auditNumber}/messages/sent/${sequence}`,
    "DELETE",
    undefined,
    "Erro ao excluir mensagem de envio",
  );
}

export function updateAuditMessageSend(auditNumber, sequence, payload) {
  return requestSentMessage(
    `/audits/${auditNumber}/messages/sent/${sequence}`,
    "PUT",
    payload,
    "Erro ao atualizar mensagem de envio",
  );
}

export function createAuditMessageSend(auditNumber, payload) {
  return requestSentMessage(
    `/audits/${auditNumber}/messages/sent`,
    "POST",
    payload,
    "Erro ao incluir mensagem de envio",
  );
}

export function sendAuditMessage(auditNumber, sequence) {
  return requestSentMessage(
    `/audits/${auditNumber}/messages/sent/${sequence}/send`,
    "POST",
    undefined,
    "Erro ao enviar mensagem",
  );
}
