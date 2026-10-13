import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getAuditTissGlosaReasons() {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });
  const response = await fetch(`${API_URL}/audits/tiss-glosa-reasons?${parameters}`, {
    credentials: "include",
  });

  if (!response.ok) throw new Error("Não foi possível carregar os motivos TISS de glosa");
  return response.json();
}
