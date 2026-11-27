import { createJsonRequester, jsonRequestOptions } from "../../common/apiRequest.js";
import { getSessionConnectionQuery } from "../../common/apiConfig";

const request = createJsonRequester("Não foi possível acessar as configurações da interface.");

function configurationPath(suffix = "") {
  return `/interface-configurations${suffix}?${getSessionConnectionQuery()}`;
}

export function getInterfaceConfigurations() {
  return request(configurationPath());
}

export async function getHonorariaRevenueGroups() {
  const response = await request(configurationPath("/honoraria-revenue-groups"));
  return response.items || [];
}

export function saveShowAuditValues(enabled) {
  return request(
    configurationPath("/show-audit-values"),
    jsonRequestOptions("PUT", { enabled: Boolean(enabled) }),
  );
}

export function saveDiscountQuantityInput(mode) {
  return request(
    configurationPath("/discount-quantity-input"),
    jsonRequestOptions("PUT", { mode }),
  );
}

export function saveDefaultReleaseMotive(motiveId) {
  return request(
    configurationPath("/default-release-motive"),
    jsonRequestOptions("PUT", { motive_id: Number(motiveId) }),
  );
}

export function saveDefaultGlosaMotive(motiveId) {
  return request(
    configurationPath("/default-glosa-motive"),
    jsonRequestOptions("PUT", { motive_id: Number(motiveId) }),
  );
}

export function saveDefaultSecondConsultationGlosaMotive(motiveId) {
  return request(
    configurationPath("/default-second-consultation-glosa-motive"),
    jsonRequestOptions("PUT", { motive_id: Number(motiveId) }),
  );
}

export function saveDefaultSecondConsultationReleaseMotive(motiveId) {
  return request(
    configurationPath("/default-second-consultation-release-motive"),
    jsonRequestOptions("PUT", { motive_id: Number(motiveId) }),
  );
}

export function saveHonorariaExpenseType(revenueGroupId) {
  return request(
    configurationPath("/honoraria-expense-type"),
    jsonRequestOptions("PUT", { revenue_group_id: Number(revenueGroupId) }),
  );
}

export function saveShowProfileSwitcher(enabled) {
  return request(
    configurationPath("/show-profile-switcher"),
    jsonRequestOptions("PUT", { enabled: Boolean(enabled) }),
  );
}
