import { applicationState } from "../../state/applicationState";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./AuditTable.css";

import AuditTableFilters from "./auditTableFilters/AuditTableFilters";
import SecondConsultationAuditFilters from "./auditTableFilters/SecondConsultationAuditFilters";
import SecondConsultationResults from "./SecondConsultationResults";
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

  async function handleAuditOpen(audit, resultPagination, guideAccountNumbers = []) {
    if (isOpeningAuditRef.current) return;
    isOpeningAuditRef.current = true;

    const currentResultPage = resultPagination?.currentPage ?? pagination.currentPage;
    if (secondConsultation) {
      setSecondResultPage(currentResultPage);
      persistSearchState({
        currentPage: currentResultPage,
        itemsPerPage: resultPagination?.itemsPerPage ?? pagination.itemsPerPage,
      });
      const sheetParameters = new URLSearchParams({
        date_from: lastFilters?.date_from || "",
        date_to: lastFilters?.date_to || "",
        accounts: guideAccountNumbers.join(","),
      });
      if (lastFilters?.provider_code) {
        sheetParameters.set("provider_code", String(lastFilters.provider_code));
      }
      navigate(`/auditorias/segunda-consulta/${audit.nrSeqAnalise}/ficha?${sheetParameters}`, {
        state: {
          audit,
          returnPath: listPath,
          secondConsultationGuideAccountNumbers: guideAccountNumbers,
        },
      });
      isOpeningAuditRef.current = false;
      return;
    }

    clearCachedAuditBillingItems(audit.nrSeqAnalise);
    startAuditEntry(audit.nrSeqAnalise);
    try {
      await clearStartAnalysisDecision(audit.nrSeqAnalise);
    } catch (error) {
      console.error("Erro ao preparar o início da análise:", error);
    }
    persistSearchState({
      currentPage: currentResultPage,
      itemsPerPage: resultPagination?.itemsPerPage ?? pagination.itemsPerPage,
    });
    applicationState.set(AUDIT_LIST_RETURN_PATH_KEY, listPath);
    applicationState.set("selectedAudit", JSON.stringify(audit));
    navigate(`/audits/${audit.nrSeqAnalise}`, {
      state: {
        audit,
        returnPath: listPath,
      },
    });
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
          <section className="second-consultation-summary" aria-label="Resumo das guias">
            <div
              className="second-consultation-summary-counts"
              role="group"
              aria-label="Resumo das guias"
              aria-live="polite"
            >
              <div className="second-consultation-summary-item">
                <span>Guias selecionadas para auditoria</span>
                <strong>{guideCounts.selected}</strong>
              </div>
              <div className="second-consultation-summary-item">
                <span>Guias não selecionadas para auditoria</span>
                <strong>{guideCounts.unselected}</strong>
              </div>
              <div className="second-consultation-summary-item is-total">
                <span>Total</span>
                <strong>{guideCounts.selected + guideCounts.unselected}</strong>
              </div>
              {guideCounts.unidentified > 0 && (
                <div className="second-consultation-summary-item">
                  <span>Contas sem guia identificável</span>
                  <strong>{guideCounts.unidentified}</strong>
                </div>
              )}
            </div>
            <div className="second-consultation-bulk-actions">
              {[
                "Liberar não selecionadas",
                "Glosar não selecionadas",
                "Liberar não auditadas",
                "Glosar não auditadas",
              ].map((action) => (
                <button
                  key={action}
                  type="button"
                  onClick={() => showSecondConsultationActionInformation(action)}
                >
                  {action}
                </button>
              ))}
            </div>
          </section>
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

function showSecondConsultationActionInformation(action) {
  window.alert(`${action}: ação informativa, ainda sem processamento. Nenhuma guia foi alterada.`);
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
