import { requestJson } from "../../common/apiRequest.js";
import { getSessionConnection } from "../../common/apiConfig";

function request(path, options = {}) {
  return requestJson(path, options, "Não foi possível acessar as configurações da interface.");
}

function configurationPath(suffix = "") {
  const query = new URLSearchParams({ connection: getSessionConnection() });
  return "/interface-configurations" + suffix + "?" + query.toString();
}

export function getInterfaceConfigurations() {
  return request(configurationPath());
}

export async function getHonorariaRevenueGroups() {
  const response = await request(configurationPath("/honoraria-revenue-groups"));
  return response.items || [];
}

export function saveShowAuditValues(enabled) {
  return request(configurationPath("/show-audit-values"), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled: Boolean(enabled) }),
  });
}

export function saveDiscountQuantityInput(mode) {
  return request(configurationPath("/discount-quantity-input"), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode }),
  });
}

export function saveDefaultReleaseMotive(motiveId) {
  return request(configurationPath("/default-release-motive"), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ motive_id: Number(motiveId) }),
  });
}

export function saveDefaultGlosaMotive(motiveId) {
  return request(configurationPath("/default-glosa-motive"), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ motive_id: Number(motiveId) }),
  });
}

export function saveHonorariaExpenseType(revenueGroupId) {
  return request(configurationPath("/honoraria-expense-type"), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ revenue_group_id: Number(revenueGroupId) }),
  });
}

export function saveShowProfileSwitcher(enabled) {
  return request(configurationPath("/show-profile-switcher"), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled: Boolean(enabled) }),
  });
}
