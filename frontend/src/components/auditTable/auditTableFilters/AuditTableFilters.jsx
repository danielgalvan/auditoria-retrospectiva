import { useEffect } from "react";

import {
  useAuditTableFilters,
  DATE_OPTION_TITLES,
  DEFAULT_DATE_OPTIONS,
  VALUE_FILTERS,
} from "./useAuditTableFilters";
import AuditTableFilterSummary from "./AuditTableFilterSummary";
import AuditBillingFilters from "./filterGroups/AuditBillingFilters";
import AuditDateAndBeneficiaryFilters from "./filterGroups/AuditDateAndBeneficiaryFilters";
import AuditCriterionFilter from "./filterGroups/AuditCriterionFilter";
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
  availableCriteria = [],
  availableCriteriaLoaded = false,
  initialFilters = null,
}) {
  const {
    filtersRef,
    isOpen,
    setIsOpen,
    isSummaryOpen,
    setIsSummaryOpen,
    closeAutomatically,
    setCloseAutomatically,
    beneficiarySelected,
    setBeneficiarySelected,
    providerSelected,
    setProviderSelected,
    dateValidation,
    clearDateValidation,
    values,
    setFilter,
    activeFilters,
    clearFilters,
    search,
  } = useAuditTableFilters({
    onFilter,
    searchOnClear,
    dateOptions,
    noneDateValue,
    defaultDateValue,
    defaultDateFrom,
    defaultDateTo,
    responsibleGroups,
    availableCriteria,
    initialFilters,
  });

  useEffect(() => {
    if (!availableCriteriaLoaded || !values.criterioAuditoria) return;
    const isAvailable = availableCriteria.some(
      (criterion) => String(criterion.sequence) === String(values.criterioAuditoria),
    );
    if (!isAvailable) setFilter("criterioAuditoria", "");
  }, [availableCriteria, availableCriteriaLoaded, setFilter, values.criterioAuditoria]);

  return (
    <section className="card-container audit-filters-card" aria-label="Filtros de auditoria">
      <div className="filters-panel-header">
        <div>
          <h2>Filtros</h2>
          {!isOpen && (
            <span className="filters-summary-count">
              {activeFilters.length
                ? activeFilters.length +
                  " filtro" +
                  (activeFilters.length > 1 ? "s" : "") +
                  " selecionado" +
                  (activeFilters.length > 1 ? "s" : "")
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
            clearDateValidation={clearDateValidation}
            beneficiaryAutocomplete={beneficiaryAutocomplete}
            beneficiarySelected={beneficiarySelected}
            setBeneficiarySelected={setBeneficiarySelected}
            responsibleGroups={responsibleGroups}
          />
          <AuditCriterionFilter
            criteria={availableCriteria}
            loading={!availableCriteriaLoaded}
            value={values.criterioAuditoria}
            onChange={(value) => setFilter("criterioAuditoria", value)}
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
      ) : null}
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

export default AuditTableFilters;
