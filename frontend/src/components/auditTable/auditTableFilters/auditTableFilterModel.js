import { AUDIT_STATUSES, PRE_TECHNICAL_AUDIT_STATUS_CODE } from "../../../constants/auditStatuses";
import { formatIsoDate } from "../../../utils/dateTime";
import { getAuditBeneficiaryTypeLabel } from "../auditBeneficiaryType";

export const DEFAULT_DATE_OPTIONS = [
  { value: "", label: "Nenhuma" },
  { value: "receivedDate", label: "Dt. recebimento protocolo" },
  { value: "startDate", label: "Dt. início" },
  { value: "endDate", label: "Dt. liberação" },
  { value: "deadlineDate", label: "Prazo da análise" },
];

export const DATE_OPTION_TITLES = {
  receivedDate: "Data de recebimento do protocolo",
  startDate: "Data de início da análise",
  endDate: "Data de liberação da análise",
  deadlineDate: "Data limite para análise",
  0: "Nenhuma data",
  1: "Data da análise",
  2: "Data de liberação da análise",
  4: "Data de recebimento do protocolo",
  5: "Data limite para análise",
};

export const VALUE_FILTERS = [
  { id: "calculatedValue", label: "Valor calculado" },
  { id: "discountedValue", label: "Valor glosado" },
  { id: "releasedValue", label: "Valor liberado" },
];

export function initialValues({
  initialFilters = null,
  defaultDateValue,
  defaultDateFrom,
  defaultDateTo,
}) {
  const savedStatuses = initialFilters?.situacao || [];
  return {
    numeroAuditoria: initialFilters?.numeroAuditoria || "",
    criterioAuditoria: initialFilters?.criterioAuditoria || "",
    auditorResponsibility: initialFilters?.auditorResponsibility || "0",
    tipo: initialFilters?.tipo || "",
    situacao: savedStatuses.filter((status) => status !== PRE_TECHNICAL_AUDIT_STATUS_CODE),
    numeroLote: initialFilters?.numeroLote || "",
    valorOriginalDe: initialFilters?.valorOriginalDe || "",
    valorOriginalAte: initialFilters?.valorOriginalAte || "",
    tipoValor: initialFilters?.tipoValor || "",
    protocoloLote: initialFilters?.protocoloLote || "",
    lotePrestador: initialFilters?.lotePrestador || "",
    codPrestador: initialFilters?.codPrestador || "",
    prestador: initialFilters?.prestador || "",
    dataPesquisa: initialFilters?.dataPesquisa ?? defaultDateValue,
    periodoPesquisa: initialFilters?.periodoPesquisa ?? defaultDateFrom,
    codBeneficiario: initialFilters?.codBeneficiario || "",
    beneficiario: initialFilters?.beneficiario || "",
    periodoConta: initialFilters?.periodoConta ?? defaultDateTo,
    grupoAuditor: initialFilters?.grupoAuditor || "",
    papelGrupo: initialFilters?.papelGrupo || "",
    tipoBeneficiario: initialFilters?.tipoBeneficiario || "",
    numeroGuiaOperadora: initialFilters?.numeroGuiaOperadora || "",
  };
}

export function reducer(state, action) {
  if (action.type === "reset") return action.value;
  return action.type === "set"
    ? {
        ...state,
        [action.field]:
          typeof action.value === "function" ? action.value(state[action.field]) : action.value,
      }
    : state;
}

export function getActiveFilters(
  v,
  responsibleGroups,
  dateOptions,
  noneDateValue,
  availableCriteria = [],
) {
  const auditNumber = v.numeroAuditoria.trim();
  if (auditNumber) {
    const selectedCriterion = availableCriteria.find(
      (criterion) => String(criterion.sequence) === String(v.criterioAuditoria),
    );
    return [
      ["Nº auditoria", auditNumber],
      ["Critério de auditoria", selectedCriterion?.name || ""],
    ].filter(([, value]) => value);
  }

  const selectedDateOption = dateOptions.find(
    (option) => String(option.value) === String(v.dataPesquisa),
  );
  return [
    ["Nº auditoria", v.numeroAuditoria],
    [
      "Critério de auditoria",
      availableCriteria.find(
        (criterion) => String(criterion.sequence) === String(v.criterioAuditoria),
      )?.name || "",
    ],
    ["Situação de análise", { 0: "", 1: "Pendentes", 2: "Assumidas" }[v.auditorResponsibility]],
    ["Tipo", v.tipo],
    [
      "Situação",
      AUDIT_STATUSES.filter((s) => v.situacao.includes(s.code))
        .map((s) => s.value)
        .join(", "),
    ],
    ["Número do lote", v.numeroLote],
    ["Valor para pesquisa", VALUE_FILTERS.find((x) => x.id === v.tipoValor)?.label || ""],
    ["Valor — De", v.valorOriginalDe],
    ["Valor — Até", v.valorOriginalAte],
    ["Protocolo do lote", v.protocoloLote],
    ["Lote Prestador", v.lotePrestador],
    ["Cód. prestador", v.codPrestador],
    ["Prestador", v.prestador],
    ["Data para pesquisa", v.dataPesquisa !== noneDateValue ? selectedDateOption?.label || "" : ""],
    ["Período de pesquisa de", formatDate(v.periodoPesquisa)],
    ["Até", formatDate(v.periodoConta)],
    ["Nº carteirinha", v.codBeneficiario],
    ["Beneficiário", v.beneficiario],
    ["Tipo beneficiário", getAuditBeneficiaryTypeLabel(v.tipoBeneficiario, "")],
    [
      "Papel do grupo",
      {
        G: "Gestão",
        E: "Enfermagem",
        M: "Médica",
        N: "Sem grupo atual",
        O: "Outros Grupos",
      }[v.papelGrupo] || "",
    ],
    [
      "Grupo auditor",
      responsibleGroups.find((group) => String(group.id) === String(v.grupoAuditor))?.name || "",
    ],
    ["Nº guia (operadora)", v.numeroGuiaOperadora],
  ].filter(([, value]) => value);
}

function formatDate(value) {
  return formatIsoDate(value, "");
}
