import { useRef, useState } from "react";

import { validateCompleteDateInputs } from "../../../utils/dateInputValidation";
import AuditTableFilterSummary from "./AuditTableFilterSummary";
import { FilterField } from "./filterGroups/FilterFields";
import "./AuditTableFilters.css";

const DATE_OPTIONS = [
  { value: "1", label: "Análise" },
  { value: "2", label: "Liberação" },
  { value: "4", label: "Recebimento do protocolo" },
  { value: "5", label: "Prazo da análise" },
];

function getLocalDate() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

function createInitialValues(initialFilters) {
  const today = getLocalDate();
  return {
    auditNumber: initialFilters?.nr_seq_analise ? String(initialFilters.nr_seq_analise) : "",
    dateFilter: initialFilters?.date_filter || "1",
    dateFrom: initialFilters?.date_from || today,
    dateTo: initialFilters?.date_to || today,
    intervalFrom:
      initialFilters?.attendance_interval_days_from == null
        ? ""
        : String(initialFilters.attendance_interval_days_from),
    intervalTo:
      initialFilters?.attendance_interval_days_to == null
        ? ""
        : String(initialFilters.attendance_interval_days_to),
  };
}

function SecondConsultationAuditFilters({ onFilter, isSearching, initialFilters }) {
  const [values, setValues] = useState(() => createInitialValues(initialFilters));
  const [isOpen, setIsOpen] = useState(true);
  const [closeAutomatically, setCloseAutomatically] = useState(true);
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const [validation, setValidation] = useState(null);
  const filtersRef = useRef(null);

  function setFilter(field, value, validationFieldIds = []) {
    setValues((current) => ({ ...current, [field]: value }));
    setValidation((current) =>
      current && [field, ...validationFieldIds].includes(current.fieldId) ? null : current,
    );
  }

  async function search() {
    if (!validateCompleteDateInputs(filtersRef.current, setValidation)) return;

    if (!values.dateFrom) {
      setValidation({ fieldId: "dateFrom", message: "Informe a data inicial." });
      return;
    }
    if (!values.dateTo) {
      setValidation({ fieldId: "dateTo", message: "Informe a data final." });
      return;
    }
    if (values.dateTo < values.dateFrom) {
      setValidation({
        fieldId: "dateTo",
        message: "A data final deve ser igual ou posterior à data inicial.",
      });
      return;
    }

    const intervalFrom = values.intervalFrom === "" ? null : Number(values.intervalFrom);
    const intervalTo = values.intervalTo === "" ? null : Number(values.intervalTo);
    if (intervalFrom != null && intervalTo != null && intervalTo < intervalFrom) {
      setValidation({
        fieldId: "intervalTo",
        message: "O limite final deve ser igual ou maior que o inicial.",
      });
      return;
    }

    setValidation(null);
    const succeeded = await onFilter({
      nr_seq_analise: values.auditNumber ? Number(values.auditNumber) : null,
      date_filter: values.dateFilter,
      date_from: values.dateFrom,
      date_to: values.dateTo,
      attendance_interval_days_from: intervalFrom,
      attendance_interval_days_to: intervalTo,
    });
    if (succeeded && closeAutomatically) setIsOpen(false);
  }

  function clearFilters() {
    setValues(createInitialValues(null));
    setValidation(null);
  }

  const selectedDateOption = DATE_OPTIONS.find((option) => option.value === values.dateFilter);
  const intervalLabel =
    values.intervalFrom || values.intervalTo
      ? `${values.intervalFrom || "0"} a ${values.intervalTo || "sem limite"} dias`
      : "";
  const activeFilters = [
    ["Nº auditoria", values.auditNumber],
    ["Data de referência", selectedDateOption?.label || ""],
    ["Período de", formatDate(values.dateFrom)],
    ["Até", formatDate(values.dateTo)],
    ["Intervalo entre atendimentos", intervalLabel],
  ].filter(([, value]) => value);

  return (
    <section className="card-container audit-filters-card" aria-label="Filtros de segunda consulta">
      <div className="filters-panel-header">
        <div>
          <h2>Filtros</h2>
          {!isOpen && (
            <span className="filters-summary-count">
              {activeFilters.length
                ? `${activeFilters.length} filtros selecionados`
                : "Nenhum filtro selecionado"}
            </span>
          )}
        </div>
        <div className="filters-panel-actions">
          <label className="automatic-close-option" htmlFor="secondConsultationCloseFilters">
            <input
              id="secondConsultationCloseFilters"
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

      {isOpen && (
        <div className="audit-table-filters" ref={filtersRef}>
          <FilterField label="Nº auditoria" htmlFor="secondConsultationAuditNumber">
            <input
              id="secondConsultationAuditNumber"
              inputMode="numeric"
              value={values.auditNumber}
              onChange={(event) => setFilter("auditNumber", event.target.value.replace(/\D/g, ""))}
            />
          </FilterField>
          <FilterField label="Data de referência" htmlFor="secondConsultationDateFilter">
            <select
              id="secondConsultationDateFilter"
              value={values.dateFilter}
              onChange={(event) => setFilter("dateFilter", event.target.value)}
            >
              {DATE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FilterField>
          <DateField
            id="dateFrom"
            inputId="secondConsultationDateFrom"
            label="Período de pesquisa de"
            value={values.dateFrom}
            validation={validation}
            onChange={(value) => setFilter("dateFrom", value, ["secondConsultationDateFrom"])}
          />
          <DateField
            id="dateTo"
            inputId="secondConsultationDateTo"
            label="Até"
            value={values.dateTo}
            validation={validation}
            onChange={(value) => setFilter("dateTo", value, ["secondConsultationDateTo"])}
          />
          <NumberField
            id="intervalFrom"
            label="Intervalo mínimo (dias)"
            value={values.intervalFrom}
            validation={validation}
            onChange={(value) => setFilter("intervalFrom", value)}
          />
          <NumberField
            id="intervalTo"
            label="Intervalo máximo (dias)"
            value={values.intervalTo}
            validation={validation}
            onChange={(value) => setFilter("intervalTo", value)}
          />
          <div className="filter-actions">
            <button type="button" onClick={clearFilters} disabled={isSearching}>
              Limpar filtro
            </button>
            <button type="button" onClick={search} disabled={isSearching}>
              {isSearching ? "Pesquisando…" : "Pesquisar"}
            </button>
          </div>
        </div>
      )}

      <AuditTableFilterSummary
        activeFilters={activeFilters}
        isDialogOpen={isSummaryOpen}
        onShowAll={() => setIsSummaryOpen(true)}
        onClose={setIsSummaryOpen}
        visible={!isOpen}
      />
    </section>
  );
}

function DateField({ id, inputId, label, value, validation, onChange }) {
  const invalid = validation?.fieldId === id || validation?.fieldId === inputId;
  return (
    <FilterField label={label} htmlFor={inputId}>
      <input
        id={inputId}
        type="date"
        value={value}
        className={invalid ? "filter-invalid-input" : ""}
        aria-invalid={invalid}
        onChange={(event) => onChange(event.target.value)}
      />
      {invalid && <span className="filter-validation-message">{validation.message}</span>}
    </FilterField>
  );
}

function NumberField({ id, label, value, validation, onChange }) {
  const invalid = validation?.fieldId === id;
  return (
    <FilterField label={label} htmlFor={`secondConsultation${id}`}>
      <input
        id={`secondConsultation${id}`}
        inputMode="numeric"
        value={value}
        placeholder="Sem limite"
        aria-invalid={invalid}
        className={invalid ? "filter-invalid-input" : ""}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, ""))}
      />
      {invalid && <span className="filter-validation-message">{validation.message}</span>}
    </FilterField>
  );
}

function formatDate(value) {
  return value ? value.split("-").reverse().join("/") : "";
}

export default SecondConsultationAuditFilters;
