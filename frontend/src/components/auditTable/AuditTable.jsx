import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./AuditTable.css";

import AuditTableHeader from "./auditTableHeader/AuditTableHeader";
import AuditTableFilters from "./auditTableFilters/AuditTableFilters";
import AuditTableData from "./auditTableData/AuditTableData";
import AuditTableFooter from "./auditTableFooter/AuditTableFooter";

import {
  searchAudits,
  searchBeneficiaries,
  searchProviders,
} from "../../services/auditSearchService";
import { clearStartAnalysisDecision } from "../../services/auditEditabilityService";
import { getResponsibleGroups } from "../../services/responsibleGroupsService";
import { clearCachedAuditBillingItems } from "../../services/auditBillingItemsCache";
import { startAuditEntry } from "../../utils/auditEditability";
import { useDebouncedAutocomplete } from "../../hooks/useDebouncedAutocomplete";

// Invalida resultados persistidos antes da troca do código interno pela carteirinha.
const LIST_STATE_KEY = "auditTableSearchState:v2";

function loadListState() {
  try {
    return JSON.parse(sessionStorage.getItem(LIST_STATE_KEY) || "null") || {};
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
  const beneficiaryAutocomplete = useDebouncedAutocomplete(searchBeneficiaries);
  const providerAutocomplete = useDebouncedAutocomplete(searchProviders);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [selectedAuditNumber, setSelectedAuditNumber] = useState(null);
  const [lastFilters, setLastFilters] = useState(savedState.filters || null);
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
        include_pre_technical_stage: filters.usuarioGestor,
        analysis_situation: Number(requestedAnalysisSituation),
        batch_number: toInteger(requestedBatchNumber),
        batch_protocol: toInteger(requestedBatchProtocol),
        beneficiary_code: requestedBeneficiaryCard || null,
        provider_code: toInteger(requestedProviderCode),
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
    setCurrentPage(1);
    setSelectedAuditNumber(null);
    return true;
  }

  const startIndex = (currentPage - 1) * itemsPerPage;

  const paginatedAudits = filteredAudits.slice(startIndex, startIndex + itemsPerPage);

  function handleItemsPerPageChange(value) {
    setItemsPerPage(value);
    setCurrentPage(1);
  }

  async function handleAuditDoubleClick(audit) {
    clearCachedAuditBillingItems(audit.nrSeqAnalise);
    startAuditEntry(audit.nrSeqAnalise);
    try {
      await clearStartAnalysisDecision(audit.nrSeqAnalise);
    } catch (error) {
      console.error("Erro ao preparar o início da análise:", error);
    }
    sessionStorage.setItem(
      LIST_STATE_KEY,
      JSON.stringify({
        audits: filteredAudits,
        transactionId,
        filters: lastFilters,
      }),
    );
    sessionStorage.setItem("selectedAudit", JSON.stringify(audit));
    navigate(`/audits/${audit.nrSeqAnalise}`, { state: { audit } });
  }

  function handleAuditSelect(audit) {
    setSelectedAuditNumber(audit.nrSeqAnalise);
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
        <AuditTableHeader />
        <p className="audit-transaction-id" aria-live="polite">
          <span>Transação atual:</span> <strong>{transactionId ?? "—"}</strong>
        </p>

        <AuditTableData
          audits={paginatedAudits}
          selectedAuditNumber={selectedAuditNumber}
          onAuditSelect={handleAuditSelect}
          onAuditDoubleClick={handleAuditDoubleClick}
        />

        <AuditTableFooter
          total={filteredAudits.length}
          currentPage={currentPage}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={handleItemsPerPageChange}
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
