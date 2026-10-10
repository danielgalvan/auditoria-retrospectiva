import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getAuditDiscountReasons(motiveType = "N") {
  const connection = getSessionConnection();

  const parameters = new URLSearchParams({ connection, ie_tipo_motivo: motiveType });
  const response = await fetch(`${API_URL}/audits/discount-reasons?${parameters}`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error("Não foi possível carregar os motivos de glosa");
  return response.json();
}
