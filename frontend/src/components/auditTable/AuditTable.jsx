import { applicationState } from "../../state/applicationState";
import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./AuditTable.css";

import AuditTableFilters from "./auditTableFilters/AuditTableFilters";
import SecondConsultationAuditFilters from "./auditTableFilters/SecondConsultationAuditFilters";
import AuditTableData from "./auditTableData/AuditTableData";
import AuditTableFooter from "./auditTableFooter/AuditTableFooter";
import AuditTableViewOptions from "./preferences/layout/AuditTableViewOptions";
import useAuditTableLayoutPreference from "./preferences/layout/useAuditTableLayoutPreference";
import useAuditTableMultiSortPreference from "./preferences/multiSort/useAuditTableMultiSortPreference";
import useAuditTablePagination from "./useAuditTablePagination";
import useAuditTableSearch from "./search/useAuditTableSearch";

import { clearStartAnalysisDecision } from "../../services/audit/workflow/auditEditabilityService";
import { clearCachedAuditBillingItems } from "../../services/audit/items/auditBillingItemsCache";
import {
  AUDIT_LIST_REFRESH_STATE_KEY,
  AUDIT_LIST_RETURN_PATH_KEY,
} from "../../services/audit/listing/auditSelectionService";
import { startAuditEntry } from "../../utils/auditEditability";

function AuditTable({ secondConsultation = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const isOpeningAuditRef = useRef(false);
  const hasRefreshedAfterWorkflowRef = useRef(false);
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
  const intervalColumnInitializedRef = useRef(false);
  const listPath = secondConsultation ? "/auditorias/segunda-consulta" : "/";

  useEffect(() => {
    if (!secondConsultation || isLoadingPreference || intervalColumnInitializedRef.current) return;

    intervalColumnInitializedRef.current = true;
    setColumnLayout((current) => ({
      ...current,
      visibleColumnIds: [
        ...current.visibleColumnIds,
        ...["guideAuthorizations", "attendanceIntervalDays"].filter(
          (id) => !current.visibleColumnIds.includes(id),
        ),
      ],
    }));
  }, [isLoadingPreference, secondConsultation, setColumnLayout]);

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
      pageNumber: 1,
      pageSize: itemsPerPage,
      sortCriteria: multiSortCriteria,
    }).then((searchCompleted) => {
      if (searchCompleted) setPageToFirst();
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
  ]);

  useEffect(() => {
    const previousCriteria = previousSortCriteriaRef.current;
    previousSortCriteriaRef.current = multiSortCriteria;
    if (haveSameSortCriteria(previousCriteria, multiSortCriteria)) return;
    if (!lastFilters || !searchId) return;

    void fetchPage(1, pagination.itemsPerPage, multiSortCriteria);
  }, [fetchPage, lastFilters, multiSortCriteria, pagination.itemsPerPage, searchId]);

  async function handleFilter(filters) {
    const searchCompleted = await search(filters, {
      pageNumber: 1,
      pageSize: pagination.itemsPerPage,
      sortCriteria: multiSortCriteria,
    });
    if (searchCompleted) pagination.setPageToFirst();
    return searchCompleted;
  }

  async function handleAuditOpen(audit) {
    if (isOpeningAuditRef.current) return;
    isOpeningAuditRef.current = true;
    clearCachedAuditBillingItems(audit.nrSeqAnalise);
    startAuditEntry(audit.nrSeqAnalise);
    try {
      await clearStartAnalysisDecision(audit.nrSeqAnalise);
    } catch (error) {
      console.error("Erro ao preparar o início da análise:", error);
    }
    persistSearchState({
      currentPage: pagination.currentPage,
      itemsPerPage: pagination.itemsPerPage,
    });
    applicationState.set(AUDIT_LIST_RETURN_PATH_KEY, listPath);
    applicationState.set("selectedAudit", JSON.stringify(audit));
    navigate(`/audits/${audit.nrSeqAnalise}`, { state: { audit, returnPath: listPath } });
    isOpeningAuditRef.current = false;
  }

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
        <AuditTableViewOptions
          title={secondConsultation ? "Auditorias Segunda Consulta" : undefined}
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
        <p className="audit-transaction-id" aria-live="polite">
          <span>Transação atual:</span> <strong>{transactionId ?? "—"}</strong>
        </p>

        {secondConsultation && guideCounts && (
          <p className="second-consultation-guide-counts" aria-live="polite">
            Guias selecionadas: <strong>{guideCounts.selected}</strong>
            {" · "}Não selecionadas: <strong>{guideCounts.unselected}</strong>
            {guideCounts.unidentified > 0 && (
              <>
                {" "}
                {" · "}Contas sem identificação da guia: <strong>{guideCounts.unidentified}</strong>
              </>
            )}
          </p>
        )}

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

        <AuditTableFooter
          total={totalCount}
          currentPage={pagination.currentPage}
          itemsPerPage={pagination.itemsPerPage}
          onPageChange={pagination.setCurrentPage}
          onItemsPerPageChange={pagination.changeItemsPerPage}
        />
      </div>
    </div>
  );
}

function haveSameSortCriteria(left, right) {
  return (
    left.length === right.length &&
    left.every(
      (criterion, index) =>
        criterion.columnId === right[index].columnId &&
        criterion.direction === right[index].direction,
    )
  );
}

export default AuditTable;
