import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

/** Carrega os grupos que podem receber uma auditoria encaminhada. */
export async function getForwardingGroups(auditNumber) {
  const connection = getSessionConnection();

  return requestJson(
    `${API_URL}/audits/forwarding-groups?${new URLSearchParams({
      connection,
      audit_number: auditNumber,
    })}`,
    {},
    "Não foi possível carregar os grupos de destino.",
  );
}
