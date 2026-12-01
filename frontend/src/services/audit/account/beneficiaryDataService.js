import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getBeneficiaryData(nrSeqAnalise, nrIdTransacao, { signal } = {}) {
  const connection = getSessionConnection();

  try {
    return await requestJson(
      `${API_URL}/audits/${nrSeqAnalise}/beneficiary?connection=${encodeURIComponent(connection)}&nr_id_transacao=${encodeURIComponent(nrIdTransacao)}`,
      {
        signal,
        headers: {
          "X-Client-Source": "frontend/src/services/beneficiaryDataService.js:10",
          "X-Client-Alert-Source": "frontend/src/components/auditDetail/AuditDetail.jsx:63",
        },
      },
      "Erro ao buscar dados do beneficiário",
    );
  } catch (cause) {
    if (cause.status === 404) {
      const error = new Error("Beneficiário não encontrado na visão do Tasy");
      error.code = "BENEFICIARY_NOT_FOUND";
      error.status = cause.status;
      throw error;
    }
    throw cause;
  }
}
