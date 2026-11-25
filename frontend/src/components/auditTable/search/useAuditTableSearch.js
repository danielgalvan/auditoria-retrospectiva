import { useCallback, useEffect, useRef, useState } from "react";

import { applicationState } from "../../../state/applicationState";
import {
  searchAudits,
  searchBeneficiaries,
  searchProviders,
  searchSecondConsultationAudits,
} from "../../../services/audit/listing/auditSearchService";
import {
  AUDIT_TABLE_SEARCH_STATE_KEY,
  SECOND_CONSULTATION_AUDIT_SEARCH_STATE_KEY,
} from "../../../services/audit/listing/auditSelectionService";
import { getResponsibleGroups } from "../../../services/audit/workflow/responsibleGroupsService";
import { getAvailableAuditCriteria } from "../../../services/admin/catalogs/auditCriteriaService";
import { useDebouncedAutocomplete } from "../../../hooks/useDebouncedAutocomplete";

const TASY_DATE_OPTIONS = [
  { value: "0", label: "Nenhuma" },
  { value: "1", label: "Análise" },
  { value: "2", label: "Liberação" },
  { value: "4", label: "Data recebimento protocolo" },
  { value: "5", label: "Prazo da análise" },
];

function loadListState(searchStateKey) {
  try {
    return JSON.parse(applicationState.get(searchStateKey) || "null") || {};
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

function toApiFilters(filters) {
  const trim = (value) => String(value || "").trim();
  return {
    nr_seq_analise: toInteger(trim(filters.numeroAuditoria)),
    criterion_sequence: toInteger(trim(filters.criterioAuditoria)),
    guide_type: filters.tipo || null,
    responsible_group: toInteger(filters.grupoAuditor),
    group_role: filters.papelGrupo || null,
    analysis_situation: Number(filters.auditorResponsibility || 0),
    batch_number: toInteger(trim(filters.numeroLote)),
    batch_protocol: toInteger(trim(filters.protocoloLote)),
    provider_protocol: trim(filters.lotePrestador) || null,
    beneficiary_code: trim(filters.codBeneficiario) || null,
    provider_code: trim(filters.codPrestador) || null,
    status_codes: filters.situacao || [],
    analysis_origin_scope: filters.tipoBeneficiario || null,
    value_filter: filters.tipoValor || null,
    amount_from: parseCurrencyInput(filters.valorOriginalDe),
    amount_to: parseCurrencyInput(filters.valorOriginalAte),
    operator_guide: trim(filters.numeroGuiaOperadora) || null,
    date_filter: filters.dataPesquisa || "0",
    date_from: filters.periodoPesquisa || null,
    date_to: filters.periodoConta || null,
  };
}

export default function useAuditTableSearch({ secondConsultation = false } = {}) {
  const searchStateKey = secondConsultation
    ? SECOND_CONSULTATION_AUDIT_SEARCH_STATE_KEY
    : AUDIT_TABLE_SEARCH_STATE_KEY;
  const searchRequest = secondConsultation ? searchSecondConsultationAudits : searchAudits;
  const [savedState] = useState(() => loadListState(searchStateKey));
  const [filteredAudits, setFilteredAudits] = useState(savedState.audits || []);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [transactionId, setTransactionId] = useState(savedState.transactionId || null);
  const [searchId, setSearchId] = useState(savedState.searchId || null);
  const [totalCount, setTotalCount] = useState(
    savedState.totalCount ?? savedState.audits?.length ?? 0,
  );
  const [guideCounts, setGuideCounts] = useState(savedState.guideCounts || null);
  const [serverPaginated, setServerPaginated] = useState(Boolean(savedState.serverPaginated));
  const [responsibleGroups, setResponsibleGroups] = useState([]);
  const [availableCriteria, setAvailableCriteria] = useState([]);
  const [availableCriteriaLoaded, setAvailableCriteriaLoaded] = useState(false);
  const [selectedAuditNumber, setSelectedAuditNumber] = useState(null);
  const [lastFilters, setLastFilters] = useState(savedState.filters || null);
  const lastApiFiltersRef = useRef(
    savedState.apiFilters ||
      (savedState.filters
        ? secondConsultation
          ? savedState.filters
          : toApiFilters(savedState.filters)
        : null),
  );
  const searchInProgressRef = useRef(false);
  const beneficiaryAutocomplete = useDebouncedAutocomplete(searchBeneficiaries);
  const providerAutocomplete = useDebouncedAutocomplete(searchProviders);

  useEffect(() => {
    if (secondConsultation) return;
    getResponsibleGroups()
      .then(setResponsibleGroups)
      .catch((error) => console.error("Erro ao buscar grupos de auditoria:", error));
  }, [secondConsultation]);

  useEffect(() => {
    if (secondConsultation) return;
    getAvailableAuditCriteria()
      .then((criteria) => {
        setAvailableCriteria(criteria);
        setAvailableCriteriaLoaded(true);
      })
      .catch((error) => {
        console.error("Erro ao buscar critérios vigentes:", error);
        setAvailableCriteriaLoaded(true);
      });
  }, [secondConsultation]);

  const applySearchResult = useCallback(
    (result) => {
      setFilteredAudits(result.audits || []);
      setTransactionId(result.transactionId || null);
      setSearchId(result.searchId || null);
      setTotalCount(result.totalCount ?? result.audits?.length ?? 0);
      setServerPaginated(Boolean(result.serverPaginated));
      if (secondConsultation) {
        setGuideCounts({
          selected: result.selectedGuideCount ?? 0,
          unselected: result.unselectedGuideCount ?? 0,
          unidentified: result.unidentifiedGuideAccountCount ?? 0,
        });
      }
    },
    [secondConsultation],
  );

  const search = useCallback(
    async (filters, options = {}) => {
      if (searchInProgressRef.current) return false;

      const { pageNumber = 1, pageSize = 10, sortCriteria = [] } = options;
      try {
        searchInProgressRef.current = true;
        setIsSearching(true);
        if (secondConsultation) setSearchError("");
        const apiFilters = secondConsultation ? filters : toApiFilters(filters);
        const result = await searchRequest({
          ...apiFilters,
          page_number: pageNumber,
          page_size: pageSize,
          page_only: false,
          sort_criteria: sortCriteria.map(({ columnId, direction }) => ({
            column_id: columnId,
            direction,
          })),
        });
        applySearchResult(result);
        lastApiFiltersRef.current = {
          ...apiFilters,
          sort_criteria: sortCriteria.map(({ columnId, direction }) => ({
            column_id: columnId,
            direction,
          })),
        };
        setLastFilters(filters);
        setSelectedAuditNumber(null);
        return true;
      } catch (error) {
        if (secondConsultation) setSearchError(getSecondConsultationSearchError(error));
        console.error(
          secondConsultation
            ? "Erro ao buscar auditorias de segunda consulta:"
            : "Erro ao buscar auditorias:",
          error,
        );
        return false;
      } finally {
        searchInProgressRef.current = false;
        setIsSearching(false);
      }
    },
    [applySearchResult, secondConsultation, searchRequest],
  );

  const fetchPage = useCallback(
    async (pageNumber, pageSize, sortCriteria = []) => {
      if (searchInProgressRef.current || !searchId) return false;
      const apiSortCriteria = sortCriteria.map(({ columnId, direction }) => ({
        column_id: columnId,
        direction,
      }));

      try {
        searchInProgressRef.current = true;
        setIsSearching(true);
        if (secondConsultation) setSearchError("");
        const result = await searchRequest({
          search_id: searchId,
          page_number: pageNumber,
          page_size: pageSize,
          page_only: true,
          sort_criteria: apiSortCriteria,
        });
        applySearchResult(result);
        return true;
      } catch (error) {
        if (error.status === 409 && lastApiFiltersRef.current) {
          try {
            const result = await searchRequest({
              ...lastApiFiltersRef.current,
              page_number: pageNumber,
              page_size: pageSize,
              page_only: false,
              sort_criteria: apiSortCriteria,
            });
            applySearchResult(result);
            return true;
          } catch (recoveryError) {
            if (secondConsultation) setSearchError(getSecondConsultationSearchError(recoveryError));
            console.error("Erro ao renovar a pesquisa de auditorias:", recoveryError);
            return false;
          }
        }
        if (secondConsultation) setSearchError(getSecondConsultationSearchError(error));
        console.error("Erro ao paginar auditorias:", error);
        return false;
      } finally {
        searchInProgressRef.current = false;
        setIsSearching(false);
      }
    },
    [applySearchResult, searchId, searchRequest, secondConsultation],
  );

  const persistSearchState = useCallback(
    (pagination = {}) => {
      applicationState.set(
        searchStateKey,
        JSON.stringify({
          audits: filteredAudits,
          transactionId,
          searchId,
          totalCount,
          ...(secondConsultation ? { guideCounts } : {}),
          serverPaginated,
          currentPage: pagination.currentPage || 1,
          itemsPerPage: pagination.itemsPerPage || 10,
          filters: lastFilters,
          apiFilters: lastApiFiltersRef.current,
        }),
      );
    },
    [
      filteredAudits,
      guideCounts,
      lastFilters,
      searchId,
      searchStateKey,
      secondConsultation,
      serverPaginated,
      totalCount,
      transactionId,
    ],
  );

  const localDate = getLocalDate();

  return {
    beneficiaryAutocomplete,
    availableCriteria,
    availableCriteriaLoaded,
    dateOptions: TASY_DATE_OPTIONS,
    filteredAudits,
    guideCounts,
    fetchPage,
    initialPage: savedState.currentPage || 1,
    initialItemsPerPage: savedState.itemsPerPage || 10,
    isSearching,
    searchError,
    lastFilters,
    localDate,
    persistSearchState,
    providerAutocomplete,
    responsibleGroups,
    search,
    searchId,
    selectedAuditNumber,
    serverPaginated,
    setSelectedAuditNumber,
    totalCount,
    transactionId,
  };
}

function getSecondConsultationSearchError(error) {
  if (error?.status === 422) {
    return "Os filtros não foram aceitos. Revise as datas e a quantidade de dias; os resultados da última pesquisa foram mantidos.";
  }
  return "Não foi possível concluir a busca de Segunda Consulta. Verifique a conexão e tente novamente; os resultados da última pesquisa foram mantidos.";
}
