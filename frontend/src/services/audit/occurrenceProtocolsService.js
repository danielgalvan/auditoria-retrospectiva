import { API_URL, getSessionConnectionQuery } from "../common/apiConfig";
import { requestBlob, requestJson } from "../common/apiRequest.js";

export function getAuditOccurrenceProtocols() {
  return requestJson(
    `${API_URL}/audits/occurrence-protocol-items?${getSessionConnectionQuery()}`,
    { cache: "no-store" },
    "Não foi possível consultar os Protocolos.",
  );
}

export function getOccurrenceProtocolDuplicates(sequence) {
  return requestJson(
    `${API_URL}/audits/occurrence-protocol-items/${sequence}/duplicates?${getSessionConnectionQuery()}`,
    { cache: "no-store" },
    "Não foi possível consultar os Protocolos.",
  );
}

export async function getOccurrenceProtocolAttachmentContent(
  occurrenceSequence,
  attachmentSequence,
) {
  return requestBlob(
    `${API_URL}/audits/occurrence-protocol-items/${occurrenceSequence}/attachments/${attachmentSequence}/content?${getSessionConnectionQuery()}`,
    { cache: "no-store" },
    "Não foi possível visualizar o anexo.",
  );
}

export async function downloadOccurrenceProtocolAttachment(occurrenceSequence, attachmentSequence) {
  return requestBlob(
    `${API_URL}/audits/occurrence-protocol-items/${occurrenceSequence}/attachments/${attachmentSequence}/download?${getSessionConnectionQuery()}`,
    { cache: "no-store" },
    "Não foi possível baixar o anexo.",
  );
}
