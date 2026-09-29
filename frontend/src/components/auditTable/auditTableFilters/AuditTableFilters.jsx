import { useEffect, useReducer, useRef, useState } from "react";

import { AUDIT_STATUSES, PRE_TECHNICAL_AUDIT_STATUS_CODE } from "../../../constants/auditStatuses";
import { validateCompleteDateInputs } from "../../../utils/dateInputValidation";
import AuditBillingFilters from "./filterGroups/AuditBillingFilters";
import AuditDateAndBeneficiaryFilters from "./filterGroups/AuditDateAndBeneficiaryFilters";
import AuditIdentificationFilters from "./filterGroups/AuditIdentificationFilters";
import "./AuditTableFilters.css";

function AuditTableFilters({
  onFilter,
  isSearching,
  searchOnClear = true,
  dateOptions = DEFAULT_DATE_OPTIONS,
  noneDateValue = "",
  defaultDateValue = noneDateValue,
  defaultDateFrom = "",
  defaultDateTo = "",
  beneficiaryAutocomplete = null,
  providerAutocomplete = null,
  responsibleGroups = [],
  initialFilters = null,
}) {
  const dialogRef = useRef(null);
  const filtersRef = useRef(null);
  const [isOpen, setIsOpen] = useState(true);
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const [closeAutomatically, setCloseAutomatically] = useState(true);
  const [beneficiarySelected, setBeneficiarySelected] = useState(false);
  const [providerSelected, setProviderSelected] = useState(false);
  const [dateValidation, setDateValidation] = useState(null);
  const [values, dispatch] = useReducer(
    reducer,
    { initialFilters, defaultDateValue, defaultDateFrom, defaultDateTo },
    initialValues,
  );
  const activeFilters = getActiveFilters(values, responsibleGroups, dateOptions, noneDateValue);
  const setFilter = (field, value) => dispatch({ type: "set", field, value });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    if (isSummaryOpen) dialog.showModal();
    else if (dialog.open) dialog.close();
    const onClose = () => setIsSummaryOpen(false);
    dialog.addEventListener("close", onClose);
    return () => dialog.removeEventListener("close", onClose);
  }, [isSummaryOpen]);

  async function clear() {
    const next = initialValues({ defaultDateValue, defaultDateFrom, defaultDateTo });
    dispatch({ type: "reset", value: next });
    if (searchOnClear) await onFilter(next);
  }
  async function search() {
    if (!validateCompleteDateInputs(filtersRef.current, setDateValidation)) return;
    setDateValidation(null);
    if ((await onFilter(values)) && closeAutomatically) setIsOpen(false);
  }

  return (
    <section className="card-container audit-filters-card" aria-label="Filtros de auditoria">
      <div className="filters-panel-header">
        <div>
          <h2>Filtros</h2>
          {!isOpen && (
            <span className="filters-summary-count">
              {activeFilters.length
                ? `${activeFilters.length} filtro${activeFilters.length > 1 ? "s" : ""} selecionado${activeFilters.length > 1 ? "s" : ""}`
                : "Nenhum filtro selecionado"}
            </span>
          )}
        </div>
        <div className="filters-panel-actions">
          <label className="automatic-close-option" htmlFor="closeFilterAutomatically">
            <input
              id="closeFilterAutomatically"
              type="checkbox"
              checked={closeAutomatically}
              onChange={(event) => setCloseAutomatically(event.target.checked)}
            />
            Fechar filtro automaticamente
          </label>
          <button
            className="filters-toggle"
            type="button"
            onClick={() => setIsOpen((open) => !open)}
            aria-expanded={isOpen}
          >
            {isOpen ? "Ocultar filtros" : "Abrir filtros"}
          </button>
        </div>
      </div>
      {isOpen ? (
        <div className="audit-table-filters" ref={filtersRef}>
          <AuditIdentificationFilters values={values} setFilter={setFilter} />
          <AuditBillingFilters
            values={values}
            setFilter={setFilter}
            valueFilters={VALUE_FILTERS}
            providerAutocomplete={providerAutocomplete}
            providerSelected={providerSelected}
            setProviderSelected={setProviderSelected}
          />
          <AuditDateAndBeneficiaryFilters
            values={values}
            setFilter={setFilter}
            dateOptions={dateOptions}
            noneDateValue={noneDateValue}
            dateTitles={DATE_OPTION_TITLES}
            dateValidation={dateValidation}
            clearDateValidation={() => setDateValidation(null)}
            beneficiaryAutocomplete={beneficiaryAutocomplete}
            beneficiarySelected={beneficiarySelected}
            setBeneficiarySelected={setBeneficiarySelected}
            responsibleGroups={responsibleGroups}
          />
          <div className="filter-actions">
            <button type="button" onClick={clear} disabled={isSearching}>
              Limpar filtro
            </button>
            <button type="button" onClick={search} disabled={isSearching}>
              {isSearching ? "Pesquisando…" : "Pesquisar"}
            </button>
          </div>
        </div>
      ) : (
        <FilterSummary activeFilters={activeFilters} onShowAll={() => setIsSummaryOpen(true)} />
      )}
      <dialog
        className="filters-summary-dialog"
        ref={dialogRef}
        aria-labelledby="filters-dialog-title"
      >
        <div className="filters-dialog-header">
          <h2 id="filters-dialog-title">Filtros selecionados</h2>
          <button type="button" onClick={() => setIsSummaryOpen(false)} aria-label="Fechar">
            ×
          </button>
        </div>
        <ul>
          {activeFilters.map(([label, value]) => (
            <li key={label}>
              <strong>{label}:</strong> {value}
            </li>
          ))}
        </ul>
      </dialog>
    </section>
  );
}

function FilterSummary({ activeFilters, onShowAll }) {
  const visible = activeFilters.slice(0, 3);
  return (
    <div className="filters-summary" aria-live="polite">
      {activeFilters.length > 0 && (
        <>
          <div className="filters-summary-list" aria-label="Filtros selecionados">
            {visible.map(([label, value]) => (
              <span className="filter-hint" key={label} title={`${label}: ${value}`}>
                <strong>{label}:</strong> {value}
              </span>
            ))}
          </div>
          {activeFilters.length > visible.length && (
            <button
              className="filters-summary-more"
              type="button"
              onClick={onShowAll}
              aria-label={`Ver todos os ${activeFilters.length} filtros selecionados`}
            >
              …
            </button>
          )}
        </>
      )}
    </div>
  );
}
function initialValues({
  initialFilters = null,
  defaultDateValue,
  defaultDateFrom,
  defaultDateTo,
}) {
  const savedStatuses = initialFilters?.situacao || [];
  return {
    numeroAuditoria: initialFilters?.numeroAuditoria || "",
    auditorResponsibility: initialFilters?.auditorResponsibility || "0",
    tipo: initialFilters?.tipo || "",
    situacao: savedStatuses.filter((status) => status !== PRE_TECHNICAL_AUDIT_STATUS_CODE),
    numeroLote: initialFilters?.numeroLote || "",
    valorOriginalDe: initialFilters?.valorOriginalDe || "",
    valorOriginalAte: initialFilters?.valorOriginalAte || "",
    tipoValor: initialFilters?.tipoValor || "",
    protocoloLote: initialFilters?.protocoloLote || "",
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
function reducer(state, action) {
  if (action.type === "reset") return action.value;
  return action.type === "set"
    ? {
        ...state,
        [action.field]:
          typeof action.value === "function" ? action.value(state[action.field]) : action.value,
      }
    : state;
}
function getActiveFilters(v, responsibleGroups, dateOptions, noneDateValue) {
  const selectedDateOption = dateOptions.find(
    (option) => String(option.value) === String(v.dataPesquisa),
  );
  return [
    ["Nº auditoria", v.numeroAuditoria],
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
    ["Cód. prestador", v.codPrestador],
    ["Prestador", v.prestador],
    ["Data para pesquisa", v.dataPesquisa !== noneDateValue ? selectedDateOption?.label || "" : ""],
    ["Período de pesquisa de", date(v.periodoPesquisa)],
    ["Até", date(v.periodoConta)],
    ["Nº carteirinha", v.codBeneficiario],
    ["Beneficiário", v.beneficiario],
    ["Tipo beneficiário", { local: "Local", interchange: "Intercâmbio" }[v.tipoBeneficiario] || ""],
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
function date(value) {
  return value ? value.split("-").reverse().join("/") : "";
}
const DEFAULT_DATE_OPTIONS = [
  { value: "", label: "Nenhuma" },
  { value: "receivedDate", label: "Dt. recebimento protocolo" },
  { value: "startDate", label: "Dt. início" },
  { value: "endDate", label: "Dt. liberação" },
  { value: "deadlineDate", label: "Prazo da análise" },
];
const DATE_OPTION_TITLES = {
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
const VALUE_FILTERS = [
  { id: "calculatedValue", label: "Valor calculado" },
  { id: "discountedValue", label: "Valor glosado" },
  { id: "releasedValue", label: "Valor liberado" },
];
export default AuditTableFilters;
