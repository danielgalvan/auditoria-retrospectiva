import { useRef, useState } from "react";

import { validateCompleteDateInputs } from "../../../utils/dateInputValidation";
import { AutocompleteFilter, FilterField } from "./filterGroups/FilterFields";
import "./AuditTableFilters.css";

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
  const { intervalOperator, intervalDays } = createInitialIntervalFilter(initialFilters);
  return {
    provider: initialFilters?.provider_name || "",
    providerCode: initialFilters?.provider_code || "",
    dateFrom: initialFilters?.date_from || today,
    dateTo: initialFilters?.date_to || today,
    intervalOperator,
    intervalDays,
  };
}

function createInitialIntervalFilter(initialFilters) {
  if (initialFilters?.attendance_interval_operator) {
    return {
      intervalOperator: initialFilters.attendance_interval_operator,
      intervalDays:
        initialFilters.attendance_interval_days == null
          ? ""
          : String(initialFilters.attendance_interval_days),
    };
  }

  const minimum = initialFilters?.attendance_interval_days_from;
  const maximum = initialFilters?.attendance_interval_days_to;
  if (minimum == null && maximum == null) {
    return { intervalOperator: "", intervalDays: "" };
  }
  if (minimum != null && maximum != null && minimum === maximum) {
    return { intervalOperator: "=", intervalDays: String(minimum) };
  }
  if (minimum != null && maximum == null) {
    return { intervalOperator: ">=", intervalDays: String(minimum) };
  }
  if (minimum == null && maximum != null) {
    return { intervalOperator: "<=", intervalDays: String(maximum) };
  }
  return { intervalOperator: "", intervalDays: "" };
}

function SecondConsultationAuditFilters({
  onFilter,
  isSearching,
  initialFilters,
  searchError,
  providerAutocomplete,
}) {
  const [values, setValues] = useState(() => createInitialValues(initialFilters));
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

    if (values.provider.trim() && !values.providerCode) {
      setValidation({ fieldId: "provider", message: "Selecione um prestador da lista." });
      return;
    }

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

    const intervalDays = values.intervalDays === "" ? null : Number(values.intervalDays);
    if ((values.intervalOperator === "") !== (intervalDays === null)) {
      setValidation({
        fieldId: "intervalDays",
        message: "Informe o comparador e os dias para filtrar o intervalo.",
      });
      return;
    }
    if (
      intervalDays !== null &&
      (!Number.isSafeInteger(intervalDays) || intervalDays > 2147483647)
    ) {
      setValidation({
        fieldId: "intervalDays",
        message: "A quantidade de dias deve ser menor ou igual a 2.147.483.647.",
      });
      return;
    }

    setValidation(null);
    await onFilter({
      provider_code: values.providerCode || null,
      provider_name: values.provider || null,
      date_from: values.dateFrom,
      date_to: values.dateTo,
      attendance_interval_operator: values.intervalOperator || null,
      attendance_interval_days: intervalDays,
    });
  }

  function clearFilters() {
    setValues(createInitialValues(null));
    setValidation(null);
  }

  return (
    <section
      className="card-container audit-filters-card second-consultation-filters-card"
      aria-label="Filtros de segunda consulta"
    >
      <div className="filters-panel-header">
        <h2>Filtros</h2>
      </div>

      {searchError && (
        <p className="filter-validation-message" role="alert">
          {searchError}
        </p>
      )}
      <div className="audit-table-filters second-consultation-filter-grid" ref={filtersRef}>
        <AutocompleteFilter
          label="Prestador"
          id="secondConsultationProvider"
          value={values.provider}
          selected={Boolean(values.providerCode)}
          autocomplete={providerAutocomplete}
          invalid={validation?.fieldId === "provider"}
          validationMessage={validation?.fieldId === "provider" ? validation.message : undefined}
          validationId={
            validation?.fieldId === "provider"
              ? "secondConsultationProviderValidation"
              : undefined
          }
          onChange={(value) => {
            setValues((current) => ({ ...current, provider: value, providerCode: "" }));
            setValidation(null);
            providerAutocomplete?.onSearch(value);
          }}
          onSelect={(item) => {
            setValues((current) => ({
              ...current,
              provider: item.name,
              providerCode: item.code || item.id,
            }));
            setValidation(null);
            providerAutocomplete?.onSelect();
          }}
          emptyMessage="Nenhum prestador encontrado."
        />
        <DateField
          id="dateFrom"
          inputId="secondConsultationDateFrom"
          label="Atendimento de"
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
        <FilterField label="Comparador do intervalo" htmlFor="secondConsultationIntervalOperator">
          <select
            id="secondConsultationIntervalOperator"
            value={values.intervalOperator}
            onChange={(event) =>
              setFilter("intervalOperator", event.target.value, ["intervalDays"])
            }
          >
            <option value="">Sem filtro</option>
            <option value="<">Menor que (&lt;)</option>
            <option value="<=">Menor ou igual (≤)</option>
            <option value="=">Igual (=)</option>
            <option value=">=">Maior ou igual (≥)</option>
            <option value=">">Maior que (&gt;)</option>
          </select>
        </FilterField>
        <NumberField
          id="intervalDays"
          label="Dias"
          value={values.intervalDays}
          validation={validation}
          onChange={(value) => setFilter("intervalDays", value)}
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
    </section>
  );
}

function DateField({ id, inputId, label, value, validation, onChange }) {
  const invalid = validation?.fieldId === id || validation?.fieldId === inputId;
  return (
    <FilterField label={label} htmlFor={inputId}>
      <div className="filter-validation-anchor">
        <input
          id={inputId}
          type="date"
          value={value}
          className={invalid ? "filter-invalid-input" : ""}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${inputId}Validation` : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        {invalid && (
          <span id={`${inputId}Validation`} className="filter-validation-tooltip" role="alert">
            {validation.message}
          </span>
        )}
      </div>
    </FilterField>
  );
}

function NumberField({ id, label, value, validation, onChange }) {
  const invalid = validation?.fieldId === id;
  const inputId = `secondConsultation${id}`;
  return (
    <FilterField label={label} htmlFor={inputId}>
      <div className="filter-validation-anchor">
        <input
          id={inputId}
          inputMode="numeric"
          value={value}
          placeholder="Sem limite"
          aria-invalid={invalid}
          className={invalid ? "filter-invalid-input" : ""}
          aria-describedby={invalid ? `${inputId}Validation` : undefined}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, ""))}
        />
        {invalid && (
          <span id={`${inputId}Validation`} className="filter-validation-tooltip" role="alert">
            {validation.message}
          </span>
        )}
      </div>
    </FilterField>
  );
}

export default SecondConsultationAuditFilters;
