import { applicationState } from "../../state/applicationState";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./AuditTable.css";

import AuditTableFilters from "./auditTableFilters/AuditTableFilters";
import AuditTableData from "./auditTableData/AuditTableData";
import AuditTableFooter from "./auditTableFooter/AuditTableFooter";
import AuditTableViewOptions from "./AuditTableViewOptions";
import useAuditTableLayoutPreference from "../../hooks/useAuditTableLayoutPreference";
import useAuditTableMultiSortPreference from "../../hooks/useAuditTableMultiSortPreference";
import useAuditTablePagination from "../../hooks/useAuditTablePagination";

import {
  searchAudits,
  searchBeneficiaries,
  searchProviders,
} from "../../services/auditSearchService";
import { AUDIT_TABLE_SEARCH_STATE_KEY } from "../../services/auditSelectionService";
import { clearStartAnalysisDecision } from "../../services/auditEditabilityService";
import { getResponsibleGroups } from "../../services/responsibleGroupsService";
import { clearCachedAuditBillingItems } from "../../services/auditBillingItemsCache";
import { startAuditEntry } from "../../utils/auditEditability";
import { useDebouncedAutocomplete } from "../../hooks/useDebouncedAutocomplete";

function loadListState() {
  try {
    return JSON.parse(applicationState.get(AUDIT_TABLE_SEARCH_STATE_KEY) || "null") || {};
  } catch {
    return {};
  }
}

function AuditTable() {
  const navigate = useNavigate();
  const savedState = loadListState();
  const [filteredAudits, setFilteredAudits] = useState(savedState.audits || []);
  const [isSearching, setIsSearching] = useState(false);
  const [transactionId, setTransactionId] = useState(savedState.transactionId || null);
  const [responsibleGroups, setResponsibleGroups] = useState([]);
  const searchInProgressRef = useRef(false);
  const isOpeningAuditRef = useRef(false);
  const beneficiaryAutocomplete = useDebouncedAutocomplete(searchBeneficiaries);
  const providerAutocomplete = useDebouncedAutocomplete(searchProviders);

  const [selectedAuditNumber, setSelectedAuditNumber] = useState(null);
  const [lastFilters, setLastFilters] = useState(savedState.filters || null);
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
  const pagination = useAuditTablePagination(filteredAudits, multiSortCriteria);

  useEffect(() => {
    getResponsibleGroups()
      .then(setResponsibleGroups)
      .catch((error) => console.error("Erro ao buscar grupos de auditoria:", error));
  }, []);

  function handleBeneficiarySearch(name) {
    beneficiaryAutocomplete.search(name);
  }

  function handleBeneficiarySelect() {
    beneficiaryAutocomplete.clear();
  }

  function handleProviderSearch(name) {
    providerAutocomplete.search(name);
  }

  function handleProviderSelect() {
    providerAutocomplete.clear();
  }

  async function handleFilter(filters) {
    if (searchInProgressRef.current) {
      return false;
    }

    const requestedAuditNumber = filters.numeroAuditoria.trim();
    const requestedGuideType = filters.tipo;
    const requestedAnalysisSituation = filters.auditorResponsibility;
    const requestedBatchNumber = filters.numeroLote.trim();
    const requestedBatchProtocol = filters.protocoloLote.trim();
    const requestedValueFilter = filters.tipoValor;
    const requestedAmountFrom = parseCurrencyInput(filters.valorOriginalDe);
    const requestedAmountTo = parseCurrencyInput(filters.valorOriginalAte);
    const requestedDateFilter = filters.dataPesquisa;
    const requestedDateFrom = filters.periodoPesquisa;
    const requestedDateTo = filters.periodoConta;
    const requestedBeneficiaryCard = filters.codBeneficiario.trim();
    const requestedProviderCode = filters.codPrestador.trim();
    const requestedOperatorGuide = filters.numeroGuiaOperadora.trim();
    let sourceAudits;

    try {
      searchInProgressRef.current = true;
      setIsSearching(true);
      const result = await searchAudits({
        nr_seq_analise: toInteger(requestedAuditNumber),
        guide_type: requestedGuideType || null,
        responsible_group: toInteger(filters.grupoAuditor),
        group_role: filters.papelGrupo || null,
        analysis_situation: Number(requestedAnalysisSituation),
        batch_number: toInteger(requestedBatchNumber),
        batch_protocol: toInteger(requestedBatchProtocol),
        beneficiary_code: requestedBeneficiaryCard || null,
        provider_code: requestedProviderCode || null,
        status_codes: filters.situacao,
        analysis_origin_scope: filters.tipoBeneficiario || null,
        value_filter: requestedValueFilter || null,
        amount_from: requestedAmountFrom,
        amount_to: requestedAmountTo,
        operator_guide: requestedOperatorGuide || null,
        date_filter: requestedDateFilter || "0",
        date_from: requestedDateFrom || null,
        date_to: requestedDateTo || null,
      });
      sourceAudits = result.audits;
      setTransactionId(result.transactionId);
    } catch (error) {
      console.error("Erro ao buscar auditorias:", error);
      return;
    } finally {
      searchInProgressRef.current = false;
      setIsSearching(false);
    }

    setFilteredAudits(sourceAudits);
    setLastFilters(filters);
    pagination.setPageToFirst();
    setSelectedAuditNumber(null);
    return true;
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
    applicationState.set(
      AUDIT_TABLE_SEARCH_STATE_KEY,
      JSON.stringify({
        audits: filteredAudits,
        transactionId,
        filters: lastFilters,
      }),
    );
    applicationState.set("selectedAudit", JSON.stringify(audit));
    navigate(`/audits/${audit.nrSeqAnalise}`, { state: { audit } });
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
      <AuditTableFilters
        onFilter={handleFilter}
        isSearching={isSearching}
        searchOnClear={false}
        dateOptions={TASY_DATE_OPTIONS}
        noneDateValue="0"
        defaultDateValue="1"
        defaultDateFrom={getLocalDate()}
        defaultDateTo={getLocalDate()}
        initialFilters={lastFilters}
        beneficiaryAutocomplete={{
          suggestions: beneficiaryAutocomplete.suggestions,
          isSearching: beneficiaryAutocomplete.isSearching,
          onSearch: handleBeneficiarySearch,
          onSelect: handleBeneficiarySelect,
        }}
        providerAutocomplete={{
          suggestions: providerAutocomplete.suggestions,
          isSearching: providerAutocomplete.isSearching,
          onSearch: handleProviderSearch,
          onSelect: handleProviderSelect,
        }}
        responsibleGroups={responsibleGroups}
      />

      <div className="audit-table-data card-container">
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
        <p className="audit-transaction-id" aria-live="polite">
          <span>Transação atual:</span> <strong>{transactionId ?? "—"}</strong>
        </p>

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
          total={filteredAudits.length}
          currentPage={pagination.currentPage}
          itemsPerPage={pagination.itemsPerPage}
          onPageChange={pagination.setCurrentPage}
          onItemsPerPageChange={pagination.changeItemsPerPage}
        />
      </div>
    </div>
  );
}

export default AuditTable;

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

const TASY_DATE_OPTIONS = [
  { value: "0", label: "Nenhuma" },
  { value: "1", label: "Análise" },
  { value: "2", label: "Liberação" },
  { value: "4", label: "Data recebimento protocolo" },
  { value: "5", label: "Prazo da análise" },
];

function getLocalDate() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
