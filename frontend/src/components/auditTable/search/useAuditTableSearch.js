import { useCallback, useEffect, useRef, useState } from "react";

import { applicationState } from "../../../state/applicationState";
import {
  searchAudits,
  searchBeneficiaries,
  searchProviders,
} from "../../../services/audit/listing/auditSearchService";
import { AUDIT_TABLE_SEARCH_STATE_KEY } from "../../../services/audit/listing/auditSelectionService";
import { getResponsibleGroups } from "../../../services/audit/workflow/responsibleGroupsService";
import { useDebouncedAutocomplete } from "../../../hooks/useDebouncedAutocomplete";

const TASY_DATE_OPTIONS = [
  { value: "0", label: "Nenhuma" },
  { value: "1", label: "Análise" },
  { value: "2", label: "Liberação" },
  { value: "4", label: "Data recebimento protocolo" },
  { value: "5", label: "Prazo da análise" },
];

function loadListState() {
  try {
    return JSON.parse(applicationState.get(AUDIT_TABLE_SEARCH_STATE_KEY) || "null") || {};
  } catch {
    return {};
  }
}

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

function getLocalDate() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function useAuditTableSearch() {
  const [savedState] = useState(loadListState);
  const [filteredAudits, setFilteredAudits] = useState(savedState.audits || []);
  const [isSearching, setIsSearching] = useState(false);
  const [transactionId, setTransactionId] = useState(savedState.transactionId || null);
  const [responsibleGroups, setResponsibleGroups] = useState([]);
  const [selectedAuditNumber, setSelectedAuditNumber] = useState(null);
  const [lastFilters, setLastFilters] = useState(savedState.filters || null);
  const searchInProgressRef = useRef(false);
  const beneficiaryAutocomplete = useDebouncedAutocomplete(searchBeneficiaries);
  const providerAutocomplete = useDebouncedAutocomplete(searchProviders);

  useEffect(() => {
    getResponsibleGroups()
      .then(setResponsibleGroups)
      .catch((error) => console.error("Erro ao buscar grupos de auditoria:", error));
  }, []);

  const search = useCallback(async (filters) => {
    if (searchInProgressRef.current) {
      return false;
    }

    const requestedAuditNumber = filters.numeroAuditoria.trim();
    const requestedGuideType = filters.tipo;
    const requestedAnalysisSituation = filters.auditorResponsibility;
    const requestedBatchNumber = filters.numeroLote.trim();
    const requestedBatchProtocol = filters.protocoloLote.trim();
    const requestedProviderProtocol = filters.lotePrestador.trim();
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
    let sourceTransactionId;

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
        provider_protocol: requestedProviderProtocol || null,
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
      sourceTransactionId = result.transactionId;
    } catch (error) {
      console.error("Erro ao buscar auditorias:", error);
      return;
    } finally {
      searchInProgressRef.current = false;
      setIsSearching(false);
    }

    setFilteredAudits(sourceAudits);
    setTransactionId(sourceTransactionId);
    setLastFilters(filters);
    setSelectedAuditNumber(null);
    return true;
  }, []);

  const persistSearchState = useCallback(() => {
    applicationState.set(
      AUDIT_TABLE_SEARCH_STATE_KEY,
      JSON.stringify({ audits: filteredAudits, transactionId, filters: lastFilters }),
    );
  }, [filteredAudits, lastFilters, transactionId]);

  const localDate = getLocalDate();

  return {
    beneficiaryAutocomplete,
    dateOptions: TASY_DATE_OPTIONS,
    filteredAudits,
    isSearching,
    lastFilters,
    localDate,
    persistSearchState,
    providerAutocomplete,
    responsibleGroups,
    search,
    selectedAuditNumber,
    setSelectedAuditNumber,
    transactionId,
  };
}
