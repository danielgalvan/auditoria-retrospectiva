import { API_URL, getSessionConnection } from "../common/apiConfig";

export function getScreenCode(pathname) {
  const path = String(pathname || "/").replace(/\/$/, "") || "/";

  if (path === "/") return "audit_list";
  if (/^\/audits\/[^/]+\/interchange-report$/.test(path)) return "interchange_report";
  if (/^\/audits\/[^/]+\/protocols$/.test(path)) return "audit_protocols";
  if (/^\/audits\/[^/]+\/protocol-item$/.test(path)) return "audit_protocol_item";
  if (/^\/audits\/[^/]+\/audit$/.test(path)) return "audit_account";
  if (/^\/audits\/[^/]+\/history$/.test(path)) return "audit_history";
  if (/^\/audits\/[^/]+\/messages$/.test(path)) return "audit_messages";
  if (/^\/analyses\/[^/]+\/internal-messages$/.test(path)) return "internal_messages";
  if (/^\/audits\/[^/]+$/.test(path)) return "audit_detail";
  if (path === "/logs") return "application_logs";
  if (path === "/trocar-perfil") return "profile_switcher";
  if (path === "/cadastros") return "catalogs";
  if (/^\/cadastros\/grupos\/[^/]+$/.test(path)) return "group_auditors";
  if (path === "/cadastros/grupos") return "group_classifications";
  if (path === "/cadastros/perfis") return "profile_auditors";
  if (path === "/cadastros/equipe-usuarios") return "users_and_team";
  if (path === "/cadastros/usuarios" || path === "/cadastros/medicos-intercambio") {
    return "users_and_team";
  }
  if (/^\/cadastros\/motivos-glosa(?:\/[^/]+)?$/.test(path)) return "discount_reasons";
  if (/^\/cadastros\/motivos-liberacao(?:\/[^/]+)?$/.test(path)) return "release_reasons";
  if (path === "/cadastros/configuracoes") return "interface_configurations";
  if (path === "/cadastros/ocorrencias") return "catalog_occurrences";
  if (path === "/about") return "about";
  return null;
}

export async function recordScreenOpened(screenCode) {
  const query = new URLSearchParams({ connection: getSessionConnection() });
  const response = await fetch(`${API_URL}/access-events/screen-opened?${query}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ screen_code: screenCode }),
  });
  if (!response.ok) {
    throw new Error("Não foi possível registrar o acesso à tela.");
  }
}
