import { applicationState } from "../../../state/applicationState";

export const TASY_DATE_OPTIONS = [
  { value: "0", label: "Nenhuma" },
  { value: "1", label: "Análise" },
  { value: "2", label: "Liberação" },
  { value: "4", label: "Data recebimento protocolo" },
  { value: "5", label: "Prazo da análise" },
];

export function loadListState(searchStateKey) {
  try {
    return JSON.parse(applicationState.get(searchStateKey) || "null") || {};
  } catch {
    return {};
  }
}

function parseCurrencyInput(value) {
  const normalizedValue = String(value || "")
    .trim()
    .replace(/\./g, "")
    .replace(",", ".");
  const numericValue = Number(normalizedValue);
  return Number.isFinite(numericValue) && normalizedValue ? numericValue : null;
}

function toInteger(value) {
  const normalizedValue = String(value || "").trim();
  return normalizedValue ? Number(normalizedValue) : null;
}

export function getLocalDate() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function toApiFilters(filters) {
  const trim = (value) => String(value || "").trim();
  return {
    nr_seq_analise: toInteger(trim(filters.numeroAuditoria)),
    criterion_sequence: toInteger(trim(filters.criterioAuditoria)),
    guide_type: filters.tipo || null,
    responsible_group: toInteger(filters.grupoAuditor),
    group_role: filters.papelGrupo || null,
    analysis_situation: Number(filters.auditorResponsibility || 0),
    batch_number: toInteger(trim(filters.numeroLote)),
    batch_protocol: toInteger(trim(filters.protocoloLote)),
    provider_protocol: trim(filters.lotePrestador) || null,
    beneficiary_code: trim(filters.codBeneficiario) || null,
    provider_code: trim(filters.codPrestador) || null,
    status_codes: filters.situacao || [],
    analysis_origin_scope: filters.tipoBeneficiario || null,
    value_filter: filters.tipoValor || null,
    amount_from: parseCurrencyInput(filters.valorOriginalDe),
    amount_to: parseCurrencyInput(filters.valorOriginalAte),
    operator_guide: trim(filters.numeroGuiaOperadora) || null,
    date_filter: filters.dataPesquisa || "0",
    date_from: filters.periodoPesquisa || null,
    date_to: filters.periodoConta || null,
  };
}

export function getSecondConsultationSearchError(error) {
  if (error?.status === 422) {
    return "Os filtros não foram aceitos. Revise as datas e a quantidade de dias; os resultados da última pesquisa foram mantidos.";
  }
  return "Não foi possível concluir a busca de Segunda Consulta. Verifique a conexão e tente novamente; os resultados da última pesquisa foram mantidos.";
}
