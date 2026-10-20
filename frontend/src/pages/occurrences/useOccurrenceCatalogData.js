import { useCallback, useEffect, useMemo, useState } from "react";

import { useCatalogFilterPreferences } from "../../hooks/useCatalogFilterPreferences";
import {
  getOccurrenceCatalog,
  updateOccurrenceConfiguration,
} from "../../services/admin/catalogs/occurrencesCatalogService";
import { getOccurrenceProtocolDuplicates } from "../../services/audit/occurrenceProtocolsService";

export const EMPTY_CLASSIFICATION = "__sem_classificacao__";
export const NO_OCCURRENCE_TYPE = "__sem_tipo__";
export const INITIAL_OCCURRENCE_FILTERS = {
  code: "",
  description: "",
  enabled: "all",
  classification: "",
  type: "",
};

function normalizeFilterValue(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

export function useOccurrenceCatalogData() {
  const [occurrences, setOccurrences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [savingSequence, setSavingSequence] = useState(null);
  const filterPreference = useCatalogFilterPreferences({
    context: "occurrences",
    initialFilters: INITIAL_OCCURRENCE_FILTERS,
  });
  const { setFilters: setSavedFilters } = filterPreference;
  const filters = useMemo(
    () => ({ ...INITIAL_OCCURRENCE_FILTERS, ...filterPreference.filters }),
    [filterPreference.filters],
  );

  const loadOccurrences = useCallback(async (isActive = () => true) => {
    if (isActive()) setLoading(true);
    setError("");
    try {
      const catalog = await getOccurrenceCatalog();
      if (isActive()) setOccurrences(catalog);
    } catch (loadError) {
      if (isActive()) {
        setError(loadError.message || "Não foi possível carregar as ocorrências.");
      }
    } finally {
      if (isActive()) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) return loadOccurrences(() => active);
      return undefined;
    });

    return () => {
      active = false;
    };
  }, [loadOccurrences]);

  const classifications = useMemo(
    () =>
      [...new Set(occurrences.map((item) => item.classification || ""))].sort((left, right) =>
        left.localeCompare(right, "pt-BR"),
      ),
    [occurrences],
  );
  const filteredOccurrences = useMemo(
    () =>
      occurrences.filter((occurrence) => {
        const matchesCode = normalizeFilterValue(occurrence.code).includes(
          normalizeFilterValue(filters.code),
        );
        const matchesDescription = normalizeFilterValue(occurrence.description).includes(
          normalizeFilterValue(filters.description),
        );
        const matchesEnabled =
          filters.enabled === "all" ||
          (filters.enabled === "enabled" ? occurrence.enabled : !occurrence.enabled);
        const matchesClassification =
          !filters.classification ||
          (filters.classification === EMPTY_CLASSIFICATION
            ? !occurrence.classification
            : occurrence.classification === filters.classification);
        const matchesType =
          !filters.type ||
          (filters.type === NO_OCCURRENCE_TYPE
            ? !occurrence.occurrenceType
            : occurrence.occurrenceType === filters.type);

        return (
          matchesCode &&
          matchesDescription &&
          matchesEnabled &&
          matchesClassification &&
          matchesType
        );
      }),
    [occurrences, filters],
  );

  const updateFilter = useCallback(
    (name, value) => setSavedFilters((current) => ({ ...current, [name]: value })),
    [setSavedFilters],
  );

  const clearFilters = useCallback(
    () => setSavedFilters(INITIAL_OCCURRENCE_FILTERS),
    [setSavedFilters],
  );

  const saveConfiguration = useCallback(async (occurrence, changes) => {
    const configuration = {
      occurrenceType:
        "occurrenceType" in changes ? changes.occurrenceType : occurrence.occurrenceType,
      enabled: "enabled" in changes ? changes.enabled : occurrence.enabled,
    };

    setSavingSequence(occurrence.sequence);
    setError("");
    setFeedback("");
    try {
      const isBecomingProtocol =
        configuration.occurrenceType === "P" && occurrence.occurrenceType !== "P";
      if (isBecomingProtocol) {
        const duplicates = await getOccurrenceProtocolDuplicates(occurrence.sequence);
        if (duplicates.length > 0) {
          const duplicateDetails = duplicates
            .map((duplicate) => {
              const items = (duplicate.items || [])
                .map((item) => `${item.code}${item.description ? ` — ${item.description}` : ""}`)
                .join(", ");
              return `${duplicate.code} — ${duplicate.description}${items ? ` (${items})` : ""}`;
            })
            .join("\n");
          const message = `Já existe outro Protocolo para o mesmo material ou procedimento:\n${duplicateDetails}\n\nDeseja continuar?`;
          if (!window.confirm(message)) return;
        }
      }
      const updated = await updateOccurrenceConfiguration(occurrence.sequence, configuration);
      setOccurrences((current) =>
        current.map((item) =>
          item.sequence === occurrence.sequence
            ? {
                ...item,
                occurrenceType: updated.occurrenceType,
                enabled: updated.enabled,
              }
            : item,
        ),
      );
      setFeedback("Configuração da ocorrência salva.");
    } catch (saveError) {
      setError(saveError.message || "Não foi possível salvar a configuração da ocorrência.");
    } finally {
      setSavingSequence(null);
    }
  }, []);

  return {
    clearFilters,
    classifications,
    error,
    feedback,
    filterPreference,
    filteredOccurrences,
    filters,
    loading,
    loadOccurrences,
    occurrences,
    saveConfiguration,
    savingSequence,
    setOccurrences,
    updateFilter,
  };
}
