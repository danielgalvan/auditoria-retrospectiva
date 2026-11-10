import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getAuditMessages(auditNumber, accountNumber, onlySelectedAccount, direction) {
  const params = new URLSearchParams({
    connection: getSessionConnection(),
    nr_seq_conta: String(accountNumber),
    only_selected_account: String(onlySelectedAccount),
    direction,
  });
  const url = API_URL + "/audits/" + auditNumber + "/messages?" + params;
  return requestJson(url, {}, "Erro ao buscar mensagens da auditoria");
}
