import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";

export async function updateAuditedCid(auditNumber, cid, position = 1) {
  const connection = getSessionConnection();

  const params = new URLSearchParams({ connection });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/audited-cid?${params}`,
    jsonRequestOptions("PATCH", { cid, position }),
    "Erro ao salvar CID da auditoria",
  );
}

export async function getSecondConsultationCidEditability(auditNumber) {
  const connection = getSessionConnection();
  const params = new URLSearchParams({ connection });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/second-consultation/cid-editability?${params}`,
    undefined,
    "Erro ao verificar permissão de edição do CID",
  );
}

export async function updateSecondConsultationAuditedCid(auditNumber, cid, position = 1) {
  const connection = getSessionConnection();
  const params = new URLSearchParams({ connection });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/second-consultation/audited-cid?${params}`,
    jsonRequestOptions("PATCH", { cid, position }),
    "Erro ao salvar CID da auditoria de Segunda Consulta",
  );
}
