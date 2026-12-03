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

import {
  TASY_DATE_OPTIONS,
  getLocalDate,
  getSecondConsultationSearchError,
  loadListState,
  toApiFilters,
} from "./auditTableSearchUtils";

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
