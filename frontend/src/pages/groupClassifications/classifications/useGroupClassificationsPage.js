import { useCallback, useEffect, useMemo, useState } from "react";

import {
  deleteGroupClassification,
  enableGroupClassification,
  getGroupClassificationCatalog,
  setGroupClassificationActive,
} from "../../../services/admin/groups/groupClassificationsService";
import { useCatalogFilterPreferences } from "../../../hooks/useCatalogFilterPreferences";
import { normalizeFilterText } from "../../../utils/normalizeFilterText";

export function useGroupClassificationsPage() {
  const [catalog, setCatalog] = useState([]);
  const filterPreference = useCatalogFilterPreferences({
    context: "classifications",
    initialFilters: { filter: "", statusFilter: "all" },
  });
  const filter = filterPreference.filters.filter ?? "";
  const statusFilter = filterPreference.filters.statusFilter ?? "all";
  const [selectedClassificationSequence, setSelectedClassificationSequence] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busySequence, setBusySequence] = useState(null);
  const [error, setError] = useState("");
  const [classificationToDelete, setClassificationToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  const loadCatalog = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
      setError("");
    }

    try {
      const classifications = await getGroupClassificationCatalog();
      setCatalog(classifications);
      setError("");
    } catch (loadError) {
      setError(loadError.message || "Não foi possível carregar as classificações.");
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    getGroupClassificationCatalog()
      .then((classifications) => {
        if (active) setCatalog(classifications);
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || "Não foi possível carregar as classificações.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const visibleCatalog = useMemo(() => {
    const normalizedFilter = normalizeFilterText(filter);
    return catalog.filter((classification) => {
      const matchesText =
        !normalizedFilter ||
        `${classification.description} ${classification.classificationSequence}`
          .toLocaleLowerCase("pt-BR")
          .includes(normalizedFilter);
      const isConfigured = classification.configurationSequence !== null;
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && classification.enabled) ||
        (statusFilter === "unconfigured" && !isConfigured) ||
        (statusFilter === "inactive" && isConfigured && !classification.enabled);

      return matchesText && matchesStatus;
    });
  }, [catalog, filter, statusFilter]);

  const selectedClassification = visibleCatalog.find(
    (classification) => classification.classificationSequence === selectedClassificationSequence,
  );

  function updateTextFilter(value) {
    filterPreference.setFilters((current) => ({ ...current, filter: value }));
    setSelectedClassificationSequence(null);
  }

  function updateStatusFilter(value) {
    filterPreference.setFilters((current) => ({ ...current, statusFilter: value }));
    setSelectedClassificationSequence(null);
  }

  function selectClassification(sequence) {
    setSelectedClassificationSequence(sequence);
  }

  async function updateClassification(classification, action) {
    const sequence = classification.classificationSequence;
    setBusySequence(sequence);
    setError("");

    try {
      await action();
      await loadCatalog(false);
    } catch (actionError) {
      setError(actionError.message || "Não foi possível atualizar a classificação.");
    } finally {
      setBusySequence(null);
    }
  }

  function changeClassificationStatus(classification) {
    const sequence = classification.classificationSequence;
    const action = classification.enabled
      ? () => setGroupClassificationActive(sequence, false)
      : classification.configurationSequence !== null
        ? () => setGroupClassificationActive(sequence, true)
        : () => enableGroupClassification(sequence);

    return updateClassification(classification, action);
  }

  function requestDelete(classification) {
    setDeleteError("");
    setClassificationToDelete(classification);
  }

  function closeDeleteDialog() {
    if (busySequence === null) setClassificationToDelete(null);
  }

  async function confirmDelete() {
    if (!classificationToDelete) return;

    const classification = classificationToDelete;
    const sequence = classification.classificationSequence;
    setBusySequence(sequence);
    setDeleteError("");
    setError("");

    try {
      await deleteGroupClassification(sequence);
      setClassificationToDelete(null);
      await loadCatalog(false);
    } catch (deleteRequestError) {
      setDeleteError(
        deleteRequestError.message ||
          "Não foi possível voltar a classificação para não configurada.",
      );
    } finally {
      setBusySequence(null);
    }
  }

  return {
    busySequence,
    catalog,
    changeClassificationStatus,
    classificationToDelete,
    closeDeleteDialog,
    confirmDelete,
    deleteError,
    error,
    filter,
    filterPreferenceLoadError: filterPreference.loadError,
    filterPreferenceSaveError: filterPreference.saveError,
    filterPreferenceSaving: filterPreference.isSaving,
    loadCatalog,
    loading,
    requestDelete,
    selectClassification,
    selectedClassification,
    selectedClassificationSequence,
    statusFilter,
    retryFilterLoad: filterPreference.retryLoad,
    retryFilterSave: filterPreference.retrySave,
    updateStatusFilter,
    updateTextFilter,
    visibleCatalog,
  };
}
