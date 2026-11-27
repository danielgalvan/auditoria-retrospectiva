import { useCallback, useEffect, useState } from "react";

import {
  getConfiguredGroupClassifications,
  getGroupsForClassification,
  resetGroupRoles,
  setGroupRole,
  setGroupRoles,
} from "../../../services/admin/groups/groupClassificationsService";
import { useCatalogFilterPreferences } from "../../../hooks/useCatalogFilterPreferences";
import { GROUP_AUDITOR_ROLE_OPTIONS } from "./groupAuditorOptions";
import { useGroupAuditorFilters } from "./useGroupAuditorFilters";
import { useGroupAuditorSelection } from "./useGroupAuditorSelection";

async function fetchClassificationGroups(classificationSequence) {
  const [groups, classifications] = await Promise.all([
    getGroupsForClassification(classificationSequence),
    getConfiguredGroupClassifications(),
  ]);

  return {
    groups,
    classification: classifications.find(
      (item) => String(item.classificationSequence) === String(classificationSequence),
    ),
  };
}

export function useGroupAuditorsPage(classificationSequence) {
  const [groups, setGroups] = useState([]);
  const [classificationName, setClassificationName] = useState("");
  const [bulkRole, setBulkRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [busySequence, setBusySequence] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const selection = useGroupAuditorSelection(groups);
  const filterPreference = useCatalogFilterPreferences({
    context: "groups",
    classificationSequence,
    initialFilters: { filter: "", statusFilter: "all", roleFilter: "all" },
  });
  const filters = useGroupAuditorFilters(
    groups,
    selection.clearSelection,
    filterPreference.filters,
    filterPreference.setFilters,
  );

  const applyGroupData = useCallback(
    ({ groups: nextGroups, classification }) => {
      setGroups(nextGroups);
      setClassificationName(
        classification?.description || "Classificação " + classificationSequence,
      );
    },
    [classificationSequence],
  );

  const refreshGroups = useCallback(async () => {
    setError("");
    try {
      applyGroupData(await fetchClassificationGroups(classificationSequence));
    } catch (loadError) {
      setError(loadError.message || "Não foi possível carregar os grupos.");
    }
  }, [applyGroupData, classificationSequence]);

  useEffect(() => {
    let active = true;

    fetchClassificationGroups(classificationSequence)
      .then((data) => {
        if (active) applyGroupData(data);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Não foi possível carregar os grupos.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [applyGroupData, classificationSequence]);

  const allFilteredGroupsSelected =
    filters.visibleGroups.length > 0 &&
    filters.visibleGroups.every((group) => selection.isSelectedGroup(group.sequence));
  const someFilteredGroupsSelected = filters.visibleGroups.some((group) =>
    selection.isSelectedGroup(group.sequence),
  );
  const resettableSelectedGroups = groups.filter(
    (group) =>
      selection.selectedGroupSequences.includes(group.sequence) &&
      group.configurationSequence != null,
  );
  const canResetSelection = resettableSelectedGroups.length > 0;

  function toggleFilteredSelection(checked) {
    selection.toggleFilteredSelection(checked, filters.visibleGroups);
  }

  async function refreshAfterAction(successMessage) {
    setFeedback(successMessage);
    await refreshGroups();
  }

  async function applyRoleToSelectedGroups() {
    if (!bulkRole || selection.selectedGroupSequences.length === 0) return;

    const resetToUnconfigured = bulkRole === "__unconfigured";
    const groupSequences = resetToUnconfigured
      ? resettableSelectedGroups.map((group) => group.sequence)
      : selection.selectedGroupSequences;
    if (groupSequences.length === 0) return;

    const roleName = GROUP_AUDITOR_ROLE_OPTIONS.find(([value]) => value === bulkRole)?.[1];
    setBulkBusy(true);
    setError("");
    setFeedback("");

    try {
      const result = resetToUnconfigured
        ? await resetGroupRoles(classificationSequence, groupSequences)
        : await setGroupRoles(classificationSequence, groupSequences, bulkRole);
      const updatedCount = result.updatedCount ?? groupSequences.length;
      const successMessage = resetToUnconfigured
        ? updatedCount +
          (updatedCount === 1
            ? " grupo voltou para Não configurado."
            : " grupos voltaram para Não configurado.")
        : "Papel “" +
          roleName +
          "” aplicado a " +
          updatedCount +
          (updatedCount === 1 ? " grupo." : " grupos.");
      selection.clearSelection();
      setBulkRole("");
      await refreshAfterAction(successMessage);
    } catch (actionError) {
      setError(
        actionError.message ||
          (resetToUnconfigured
            ? "Não foi possível remover os papéis selecionados."
            : "Não foi possível aplicar o papel aos grupos selecionados."),
      );
    } finally {
      setBulkBusy(false);
    }
  }

  async function inactivateGroup(group) {
    setBusySequence(group.sequence);
    setError("");
    setFeedback("");

    try {
      await setGroupRole(classificationSequence, group.sequence, group.role, false);
      await refreshAfterAction("Configuração de “" + group.name + "” inativada.");
    } catch (actionError) {
      setError(actionError.message || "Não foi possível atualizar o grupo.");
    } finally {
      setBusySequence(null);
    }
  }

  async function reactivateGroup(group) {
    if (!group.role) {
      setError("O grupo não possui um papel salvo para reativar.");
      return;
    }

    setBusySequence(group.sequence);
    setError("");
    setFeedback("");

    try {
      await setGroupRole(classificationSequence, group.sequence, group.role, true);
      await refreshAfterAction("Configuração de “" + group.name + "” reativada.");
    } catch (actionError) {
      setError(actionError.message || "Não foi possível reativar o grupo.");
    } finally {
      setBusySequence(null);
    }
  }

  const classificationTitle = classificationName || "Classificação " + classificationSequence;
  const pageTitle = /^classificação\b/i.test(classificationTitle)
    ? classificationTitle
    : "Classificação " + classificationTitle;

  return {
    ...filters,
    ...selection,
    allFilteredGroupsSelected,
    applyRoleToSelectedGroups,
    bulkBusy,
    bulkRole,
    busySequence,
    canResetSelection,
    classificationSequence,
    error,
    feedback,
    filterPreferenceLoadError: filterPreference.loadError,
    filterPreferenceSaveError: filterPreference.saveError,
    filterPreferenceSaving: filterPreference.isSaving,
    groups,
    inactivateGroup,
    loading,
    pageTitle,
    reactivateGroup,
    refreshGroups,
    setBulkRole,
    retryFilterLoad: filterPreference.retryLoad,
    retryFilterSave: filterPreference.retrySave,
    someFilteredGroupsSelected,
    toggleFilteredSelection,
  };
}
