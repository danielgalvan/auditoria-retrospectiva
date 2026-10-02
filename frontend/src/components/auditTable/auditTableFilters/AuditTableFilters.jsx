import { useEffect, useReducer, useRef, useState } from "react";

import { validateCompleteDateInputs } from "../../../utils/dateInputValidation";
import {
  DATE_OPTION_TITLES,
  DEFAULT_DATE_OPTIONS,
  VALUE_FILTERS,
  getActiveFilters,
  initialValues,
  reducer,
} from "./auditTableFilterModel";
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
export default AuditTableFilters;
