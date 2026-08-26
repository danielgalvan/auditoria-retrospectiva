import { API_URL } from "./apiConfig";

export async function getAudits(
  nrSeqAnalise,
  auditorResponsibility = "all",
  guideType,
  responsibleGroup,
  auditStatus,
  batchNumber,
  batchProtocol,
  providerName,
  originalValueFrom,
  originalValueTo,
  dateFilter,
  dateFrom,
  dateTo,
  beneficiaryCode,
  beneficiaryName,
  operatorGuide,
  releaseAuditAlert,
  analysisOrigin,
) {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const params = new URLSearchParams({ connection });

  if (nrSeqAnalise) {
    params.set("nr_seq_analise", nrSeqAnalise);
  }

  if (auditorResponsibility !== "all") {
    params.set("auditor_responsibility", auditorResponsibility);
  }

  if (guideType) {
    params.set("guide_type", guideType);
  }

  if (responsibleGroup) {
    params.set("responsible_group", responsibleGroup);
  }

  if (auditStatus) {
    params.set("audit_status", auditStatus);
  }

  if (batchNumber) {
    params.set("batch_number", batchNumber);
  }

  if (batchProtocol) {
    params.set("batch_protocol", batchProtocol);
  }

  if (providerName) {
    params.set("provider_name", providerName);
  }

  if (originalValueFrom !== undefined) {
    params.set("original_value_from", originalValueFrom);
  }

  if (originalValueTo !== undefined) {
    params.set("original_value_to", originalValueTo);
  }

  if (dateFilter) {
    params.set("date_filter", dateFilter);
  }

  if (dateFrom) {
    params.set("date_from", dateFrom);
  }

  if (dateTo) {
    params.set("date_to", dateTo);
  }

  if (beneficiaryCode) {
    params.set("beneficiary_code", beneficiaryCode);
  }

  if (beneficiaryName) {
    params.set("beneficiary_name", beneficiaryName);
  }

  if (operatorGuide) {
    params.set("operator_guide", operatorGuide);
  }

  if (releaseAuditAlert) {
    params.set("release_audit_alert", "true");
  }

  if (analysisOrigin) {
    params.set("analysis_origin", analysisOrigin);
  }

  const response = await fetch(
    `${API_URL}/audits/?${params}`,
    { credentials: "include" },
  );

  if (!response.ok) {
    throw new Error("Erro ao buscar auditorias");
  }

  return response.json();
}

export async function getResponsibleGroups() {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const response = await fetch(
    `${API_URL}/audits/responsible-groups?${new URLSearchParams({ connection })}`,
    { credentials: "include" },
  );

  if (!response.ok) {
    throw new Error("Erro ao buscar grupos responsáveis");
  }

  return response.json();
}
