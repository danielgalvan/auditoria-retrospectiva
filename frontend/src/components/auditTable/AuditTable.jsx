import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./AuditTable.css";

import AuditTableFilters from "./auditTableFilters/AuditTableFilters";
import { haveSameSortCriteria } from "./sortCriteria";
import SecondConsultationAuditFilters from "./auditTableFilters/SecondConsultationAuditFilters";
import SecondConsultationResults from "./SecondConsultationResults";
import SecondConsultationSummary from "./SecondConsultationSummary";
import AuditTableData from "./auditTableData/AuditTableData";
import AuditTableFooter from "./auditTableFooter/AuditTableFooter";
import AuditTableViewOptions from "./preferences/layout/AuditTableViewOptions";
import useAuditTableLayoutPreference from "./preferences/layout/useAuditTableLayoutPreference";
import useAuditTableMultiSortPreference from "./preferences/multiSort/useAuditTableMultiSortPreference";
import useAuditTablePagination from "./useAuditTablePagination";
import useAuditTableSearch from "./search/useAuditTableSearch";
import useAuditTableAuditNavigation from "./useAuditTableAuditNavigation";

import { AUDIT_LIST_REFRESH_STATE_KEY } from "../../services/audit/listing/auditSelectionService";

function AuditTable({ secondConsultation = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const hasRefreshedAfterWorkflowRef = useRef(false);
  const refreshAfterSecondConsultationBatchRef = useRef(false);
  const clearSecondConsultationBatchResultsRef = useRef(() => {});
  const {
    beneficiaryAutocomplete,
    availableCriteria,
    availableCriteriaLoaded,
    dateOptions,
    filteredAudits,
    guideCounts,
    fetchPage,
    initialPage,
    initialItemsPerPage,
    isSearching,
    lastFilters,
    localDate,
    persistSearchState,
    providerAutocomplete,
    responsibleGroups,
    search,
    searchError,
    searchId,
    serverPaginated,
    selectedAuditNumber,
    setSelectedAuditNumber,
    totalCount,
    transactionId,
  } = useAuditTableSearch({ secondConsultation });
  const {
    columnLayout,
    setColumnLayout,
    preferenceOrigin,
    isLoadingPreference,
    preferenceLoadError,
    activatePreference,
    updateColumnWidth,
  } = useAuditTableLayoutPreference();
  const {
    criteria: multiSortCriteria,
    setCriteria: setMultiSortCriteria,
    preferenceOrigin: multiSortPreferenceOrigin,
    isLoadingPreference: isLoadingMultiSortPreference,
    preferenceLoadError: multiSortPreferenceLoadError,
    activatePreference: activateMultiSortPreference,
  } = useAuditTableMultiSortPreference({
    enabled: !isLoadingPreference,
    visibleColumnIds: columnLayout.visibleColumnIds,
  });
  const pagination = useAuditTablePagination(filteredAudits, multiSortCriteria, {
    serverPaginated,
    onServerPageChange: (pageNumber, pageSize) =>
      fetchPage(pageNumber, pageSize, multiSortCriteria),
    initialPage,
    initialItemsPerPage,
  });
  const { itemsPerPage, setPageToFirst } = pagination;
  const previousSortCriteriaRef = useRef(multiSortCriteria);
  const previousSecondSearchRef = useRef(false);
  const [secondResultPage, setSecondResultPage] = useState(initialPage);
  const [requiresSecondResultsRefresh] = useState(
    () =>
      secondConsultation &&
      (serverPaginated ||
        filteredAudits.some((audit) =>
          (audit.currentGuides || []).some((guide) =>
            (guide.accountNumbers || []).some((number) => {
              const account = (audit.accountCooperators || []).find(
                (item) => String(item.accountNumber) === String(number),
              );
              return !account || !Object.hasOwn(account, "beneficiaryName");
            }),
          ),
        )),
  );
  const listPath = secondConsultation ? "/auditorias/segunda-consulta" : "/";
  const registerClearSecondConsultationBatchResults = useCallback((clearResults) => {
    clearSecondConsultationBatchResultsRef.current =
      typeof clearResults === "function" ? clearResults : () => {};
  }, []);
  const clearSecondConsultationBatchResults = useCallback(() => {
    if (secondConsultation) clearSecondConsultationBatchResultsRef.current();
  }, [secondConsultation]);
  const navigateToAudit = useAuditTableAuditNavigation({
    secondConsultation,
    listPath,
    lastFilters,
    pagination,
    persistSearchState,
    setSecondResultPage,
  });
  const handleAuditOpen = useCallback(
    (...args) => {
      clearSecondConsultationBatchResults();
      return navigateToAudit(...args);
    },
    [clearSecondConsultationBatchResults, navigateToAudit],
  );

  useEffect(() => {
    if (
      !secondConsultation ||
      !requiresSecondResultsRefresh ||
      !lastFilters ||
      previousSecondSearchRef.current
    )
      return;
    previousSecondSearchRef.current = true;
    void search({ ...lastFilters, nr_seq_analise: null }, { pageSize: null });
  }, [lastFilters, requiresSecondResultsRefresh, search, secondConsultation]);

  useEffect(() => {
    if (!location.state?.[AUDIT_LIST_REFRESH_STATE_KEY]) {
      hasRefreshedAfterWorkflowRef.current = false;
      return;
    }
    if (
      hasRefreshedAfterWorkflowRef.current ||
      isLoadingPreference ||
      isLoadingMultiSortPreference
    ) {
      return;
    }

    hasRefreshedAfterWorkflowRef.current = true;
    navigate(listPath, { replace: true, state: null });
    if (!lastFilters) return;

    void search(lastFilters, {
      pageNumber: secondConsultation ? secondResultPage : 1,
      pageSize: secondConsultation ? null : itemsPerPage,
      sortCriteria: secondConsultation ? [] : multiSortCriteria,
    }).then((searchCompleted) => {
      if (searchCompleted) {
        if (!secondConsultation) setPageToFirst();
      }
    });
  }, [
    isLoadingMultiSortPreference,
    isLoadingPreference,
    lastFilters,
    location.state,
    listPath,
    multiSortCriteria,
    navigate,
    itemsPerPage,
    setPageToFirst,
    search,
    secondConsultation,
    secondResultPage,
  ]);

  useEffect(() => {
    if (secondConsultation) return;
    const previousCriteria = previousSortCriteriaRef.current;
    previousSortCriteriaRef.current = multiSortCriteria;
    if (haveSameSortCriteria(previousCriteria, multiSortCriteria)) return;
    if (!lastFilters || !searchId) return;

    void fetchPage(1, pagination.itemsPerPage, multiSortCriteria);
  }, [
    fetchPage,
    lastFilters,
    multiSortCriteria,
    pagination.itemsPerPage,
    searchId,
    secondConsultation,
  ]);

  async function handleFilter(filters) {
    clearSecondConsultationBatchResults();
    const searchCompleted = await search(filters, {
      pageNumber: 1,
      pageSize: secondConsultation ? null : pagination.itemsPerPage,
      sortCriteria: secondConsultation ? [] : multiSortCriteria,
    });
    if (searchCompleted) {
      pagination.setPageToFirst();
      if (secondConsultation) setSecondResultPage(1);
    }
    return searchCompleted;
  }

  const refreshSecondConsultationResults = useCallback(() => {
    if (!secondConsultation || !lastFilters) return;
    void search(lastFilters, {
      pageNumber: secondResultPage,
      pageSize: null,
      sortCriteria: [],
    });
  }, [lastFilters, search, secondConsultation, secondResultPage]);

  useEffect(() => {
    if (
      !secondConsultation ||
      !refreshAfterSecondConsultationBatchRef.current ||
      isSearching ||
      !lastFilters
    ) {
      return;
    }
    refreshAfterSecondConsultationBatchRef.current = false;
    refreshSecondConsultationResults();
  }, [isSearching, lastFilters, refreshSecondConsultationResults, secondConsultation]);

  const handleSecondConsultationBatchCompleted = useCallback(() => {
    if (!secondConsultation || !lastFilters) return;
    refreshAfterSecondConsultationBatchRef.current = true;
    if (isSearching) return;
    refreshAfterSecondConsultationBatchRef.current = false;
    refreshSecondConsultationResults();
  }, [isSearching, lastFilters, refreshSecondConsultationResults, secondConsultation]);

  function handleAuditSelect(audit) {
    setSelectedAuditNumber(audit.nrSeqAnalise);
  }

  function handleColumnOrderChange(visibleOrder) {
    setColumnLayout((current) => {
      const visibleIds = new Set(current.visibleColumnIds);
      let nextVisibleIndex = 0;

      return {
        ...current,
        columnOrder: current.columnOrder.map((id) =>
          visibleIds.has(id) ? visibleOrder[nextVisibleIndex++] : id,
        ),
      };
    });
  }

  return (
    <div className="audit-table-wrapper">
      {secondConsultation ? (
        <SecondConsultationAuditFilters
          onFilter={handleFilter}
          isSearching={isSearching}
          initialFilters={lastFilters}
          searchError={searchError}
          providerAutocomplete={{
            suggestions: providerAutocomplete.suggestions,
            isSearching: providerAutocomplete.isSearching,
            onSearch: providerAutocomplete.search,
            onSelect: providerAutocomplete.clear,
          }}
        />
      ) : (
        <AuditTableFilters
          onFilter={handleFilter}
          isSearching={isSearching}
          searchOnClear={false}
          dateOptions={dateOptions}
          noneDateValue="0"
          defaultDateValue="1"
          defaultDateFrom={localDate}
          defaultDateTo={localDate}
          initialFilters={lastFilters}
          beneficiaryAutocomplete={{
            suggestions: beneficiaryAutocomplete.suggestions,
            isSearching: beneficiaryAutocomplete.isSearching,
            onSearch: beneficiaryAutocomplete.search,
            onSelect: beneficiaryAutocomplete.clear,
          }}
          providerAutocomplete={{
            suggestions: providerAutocomplete.suggestions,
            isSearching: providerAutocomplete.isSearching,
            onSearch: providerAutocomplete.search,
            onSelect: providerAutocomplete.clear,
          }}
          responsibleGroups={responsibleGroups}
          availableCriteria={availableCriteria}
          availableCriteriaLoaded={availableCriteriaLoaded}
        />
      )}

      <div className="audit-table-data card-container">
        {secondConsultation ? (
          <h4>Auditorias Segunda Consulta</h4>
        ) : (
          <AuditTableViewOptions
            columnLayout={columnLayout}
            onColumnLayoutChange={setColumnLayout}
            columnPreferenceOrigin={preferenceOrigin}
            isLoadingColumnPreference={isLoadingPreference}
            columnPreferenceLoadError={preferenceLoadError}
            activateColumnPreference={activatePreference}
            multiSortCriteria={multiSortCriteria}
            onMultiSortCriteriaChange={setMultiSortCriteria}
            multiSortPreferenceOrigin={multiSortPreferenceOrigin}
            isLoadingMultiSortPreference={isLoadingMultiSortPreference}
            multiSortPreferenceLoadError={multiSortPreferenceLoadError}
            activateMultiSortPreference={activateMultiSortPreference}
          />
        )}
        {!secondConsultation && (
          <p className="audit-transaction-id" aria-live="polite">
            <span>Transação atual:</span> <strong>{transactionId ?? "—"}</strong>
          </p>
        )}

        {secondConsultation ? (
          <SecondConsultationResults
            key={transactionId ?? "empty"}
            audits={filteredAudits}
            onAuditOpen={handleAuditOpen}
            initialPage={secondResultPage}
            initialItemsPerPage={initialItemsPerPage}
          />
        ) : (
          <AuditTableData
            audits={pagination.paginatedAudits}
            selectedAuditNumber={selectedAuditNumber}
            onAuditSelect={handleAuditSelect}
            onAuditOpen={handleAuditOpen}
            columnOrder={columnLayout.columnOrder}
            visibleColumnIds={columnLayout.visibleColumnIds}
            columnWidths={columnLayout.columnWidths}
            sortCriteria={multiSortCriteria}
            onColumnWidthChange={updateColumnWidth}
            onColumnOrderChange={handleColumnOrderChange}
          />
        )}

        {secondConsultation && guideCounts && (
          <SecondConsultationSummary
            searchId={searchId}
            guideCounts={guideCounts}
            onCompleted={handleSecondConsultationBatchCompleted}
            onClearCompletedReady={registerClearSecondConsultationBatchResults}
          />
        )}

        {!secondConsultation && (
          <AuditTableFooter
            total={totalCount}
            currentPage={pagination.currentPage}
            itemsPerPage={pagination.itemsPerPage}
            onPageChange={pagination.setCurrentPage}
            onItemsPerPageChange={pagination.changeItemsPerPage}
          />
        )}
      </div>
    </div>
  );
}

export default AuditTable;
