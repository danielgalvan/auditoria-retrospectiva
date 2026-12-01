import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getResponsibleGroups() {
  const connection = getSessionConnection();

  return requestJson(
    `${API_URL}/audits/responsible-groups?${new URLSearchParams({ connection })}`,
    {},
    "Erro ao buscar grupos de auditoria",
  );
}
