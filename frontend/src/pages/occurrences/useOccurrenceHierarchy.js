import { useEffect, useState } from "react";

import {
  getOccurrenceFilterItems,
  getOccurrenceRuleFilters,
  getOccurrenceRules,
} from "../../services/admin/catalogs/occurrencesCatalogService";

export function useOccurrenceHierarchy(occurrenceSequence) {
  const [occurrenceRules, setOccurrenceRules] = useState([]);
  const [selectedRuleSequence, setSelectedRuleSequence] = useState(null);
  const [ruleFilters, setRuleFilters] = useState([]);
  const [selectedFilterSequence, setSelectedFilterSequence] = useState(null);
  const [filterItems, setFilterItems] = useState([]);
  const [selectedFilterItem, setSelectedFilterItem] = useState(null);
  const [showFilterItemDetails, setShowFilterItemDetails] = useState(false);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [rulesError, setRulesError] = useState("");
  const [rulesRetryCount, setRulesRetryCount] = useState(0);
  const [ruleFiltersLoading, setRuleFiltersLoading] = useState(false);
  const [ruleFiltersError, setRuleFiltersError] = useState("");
  const [ruleFiltersRetryCount, setRuleFiltersRetryCount] = useState(0);
  const [filterItemsLoading, setFilterItemsLoading] = useState(false);
  const [filterItemsError, setFilterItemsError] = useState("");
  const [filterItemsRetryCount, setFilterItemsRetryCount] = useState(0);

  useEffect(() => {
    if (occurrenceSequence === null) return undefined;

    let active = true;
    getOccurrenceRules(occurrenceSequence)
      .then((rules) => {
        if (active) {
          setOccurrenceRules(rules);
          if (rules.length > 0) {
            setRuleFiltersLoading(true);
            setSelectedRuleSequence(rules[0].sequence);
          }
        }
      })
      .catch((loadError) => {
        if (active) {
          setRulesError(loadError.message || "Não foi possível carregar as regras da ocorrência.");
        }
      })
      .finally(() => {
        if (active) setRulesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [occurrenceSequence, rulesRetryCount]);

  useEffect(() => {
    if (occurrenceSequence === null || selectedRuleSequence === null) return undefined;

    let active = true;
    getOccurrenceRuleFilters(occurrenceSequence, selectedRuleSequence)
      .then((filters) => {
        if (active) {
          setRuleFilters(filters);
          if (filters.length > 0 && filters[0].sequence != null) {
            setFilterItemsLoading(true);
            setSelectedFilterSequence(filters[0].sequence);
          }
        }
      })
      .catch((loadError) => {
        if (active) {
          setRuleFiltersError(
            loadError.message || "Não foi possível carregar os filtros da regra.",
          );
        }
      })
      .finally(() => {
        if (active) setRuleFiltersLoading(false);
      });

    return () => {
      active = false;
    };
  }, [occurrenceSequence, selectedRuleSequence, ruleFiltersRetryCount]);

  useEffect(() => {
    if (
      occurrenceSequence === null ||
      selectedRuleSequence === null ||
      selectedFilterSequence === null
    ) {
      return undefined;
    }

    let active = true;
    getOccurrenceFilterItems(occurrenceSequence, selectedRuleSequence, selectedFilterSequence)
      .then((items) => {
        if (active) {
          setFilterItems(items);
          setSelectedFilterItem(
            items.length > 0 ? { sequence: items[0].sequence, type: items[0].type } : null,
          );
        }
      })
      .catch((loadError) => {
        if (active) {
          setFilterItemsError(loadError.message || "Não foi possível carregar os itens do filtro.");
        }
      })
      .finally(() => {
        if (active) setFilterItemsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [occurrenceSequence, selectedRuleSequence, selectedFilterSequence, filterItemsRetryCount]);

  const selectedRule = occurrenceRules.find((rule) => rule.sequence === selectedRuleSequence);
  const selectedRuleFilter = ruleFilters.find(
    (filter) => filter.sequence === selectedFilterSequence,
  );
  const selectedItem = filterItems.find(
    (item) =>
      item.sequence === selectedFilterItem?.sequence && item.type === selectedFilterItem?.type,
  );

  function resetForOpen() {
    setOccurrenceRules([]);
    setSelectedRuleSequence(null);
    setRuleFilters([]);
    setSelectedFilterSequence(null);
    setFilterItems([]);
    setSelectedFilterItem(null);
    setShowFilterItemDetails(false);
    setRuleFiltersLoading(false);
    setFilterItemsLoading(false);
    setRulesError("");
    setRuleFiltersError("");
    setFilterItemsError("");
    setRulesLoading(true);
  }

  function resetForClose() {
    resetForOpen();
    setRulesLoading(false);
  }

  function selectRule(rule) {
    if (selectedRuleSequence === rule.sequence) return;

    setRuleFilters([]);
    setSelectedFilterSequence(null);
    setFilterItems([]);
    setSelectedFilterItem(null);
    setShowFilterItemDetails(false);
    setFilterItemsLoading(false);
    setRuleFiltersError("");
    setFilterItemsError("");
    setRuleFiltersLoading(true);
    setSelectedRuleSequence(rule.sequence);
  }

  function selectFilter(filter) {
    if (selectedFilterSequence === filter.sequence) return;

    setFilterItems([]);
    setSelectedFilterItem(null);
    setShowFilterItemDetails(false);
    setFilterItemsError("");
    setFilterItemsLoading(true);
    setSelectedFilterSequence(filter.sequence);
  }

  function retryRules() {
    setRulesError("");
    setRulesLoading(true);
    setRulesRetryCount((current) => current + 1);
  }

  function retryRuleFilters() {
    setRuleFiltersError("");
    setRuleFiltersLoading(true);
    setRuleFiltersRetryCount((current) => current + 1);
  }

  function retryFilterItems() {
    setFilterItemsError("");
    setFilterItemsLoading(true);
    setFilterItemsRetryCount((current) => current + 1);
  }

  return {
    filterItems,
    filterItemsError,
    filterItemsLoading,
    occurrenceRules,
    resetForClose,
    resetForOpen,
    retryFilterItems,
    retryRuleFilters,
    retryRules,
    ruleFilters,
    ruleFiltersError,
    ruleFiltersLoading,
    rulesError,
    rulesLoading,
    selectFilter,
    selectItem: (item) => setSelectedFilterItem({ sequence: item.sequence, type: item.type }),
    selectRule,
    selectedFilterItem,
    selectedFilterSequence,
    selectedItem,
    selectedRule,
    selectedRuleFilter,
    selectedRuleSequence,
    setShowFilterItemDetails,
    showFilterItemDetails,
  };
}
