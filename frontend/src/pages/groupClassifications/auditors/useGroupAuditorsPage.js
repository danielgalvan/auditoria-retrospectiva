import { useCallback, useEffect, useState } from "react";

import {
  deleteGroupRole,
  getConfiguredGroupClassifications,
  getGroupsForClassification,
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
  const [groupToDelete, setGroupToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");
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
        classification?.description || `Classificação ${classificationSequence}`,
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
        if (active) {
          setError(loadError.message || "Não foi possível carregar os grupos.");
        }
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

  function toggleFilteredSelection(checked) {
    selection.toggleFilteredSelection(checked, filters.visibleGroups);
  }

  async function refreshAfterAction(successMessage) {
    setFeedback(successMessage);
    await refreshGroups();
  }

  async function applyRoleToSelectedGroups() {
    if (!bulkRole || selection.selectedGroupSequences.length === 0) return;

    const selectedCount = selection.selectedGroupSequences.length;
    const roleName = GROUP_AUDITOR_ROLE_OPTIONS.find(([value]) => value === bulkRole)?.[1];
    setBulkBusy(true);
    setError("");
    setFeedback("");

    try {
      const result = await setGroupRoles(
        classificationSequence,
        selection.selectedGroupSequences,
        bulkRole,
      );
      const updatedCount = result.updatedCount ?? selectedCount;
      const groupNoun = updatedCount === 1 ? "grupo" : "grupos";
      selection.clearSelection();
      await refreshAfterAction(`Papel “${roleName}” aplicado a ${updatedCount} ${groupNoun}.`);
    } catch (actionError) {
      setError(actionError.message || "Não foi possível aplicar o papel aos grupos selecionados.");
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
      await refreshAfterAction(`Configuração de “${group.name}” inativada.`);
    } catch (actionError) {
      setError(actionError.message || "Não foi possível atualizar o grupo.");
    } finally {
      setBusySequence(null);
    }
  }

  function requestGroupDeletion(group) {
    setDeleteError("");
    setGroupToDelete(group);
  }

  function closeDeleteDialog() {
    if (busySequence === null) setGroupToDelete(null);
  }

  async function confirmDelete() {
    if (!groupToDelete) return;

    const group = groupToDelete;
    setBusySequence(group.sequence);
    setDeleteError("");
    setError("");
    setFeedback("");

    try {
      await deleteGroupRole(classificationSequence, group.sequence);
      setGroupToDelete(null);
      await refreshAfterAction(`Configuração do grupo “${group.name}” excluída.`);
    } catch (deleteRequestError) {
      setDeleteError(deleteRequestError.message || "Não foi possível excluir a configuração.");
    } finally {
      setBusySequence(null);
    }
  }

  const classificationTitle = classificationName || `Classificação ${classificationSequence}`;
  const pageTitle = /^classificação\b/i.test(classificationTitle)
    ? classificationTitle
    : `Classificação ${classificationTitle}`;

  return {
    ...filters,
    ...selection,
    allFilteredGroupsSelected,
    applyRoleToSelectedGroups,
    bulkBusy,
    bulkRole,
    busySequence,
    classificationSequence,
    deleteError,
    error,
    feedback,
    filterPreferenceLoadError: filterPreference.loadError,
    filterPreferenceSaveError: filterPreference.saveError,
    filterPreferenceSaving: filterPreference.isSaving,
    groupToDelete,
    groups,
    inactivateGroup,
    loading,
    pageTitle,
    refreshGroups,
    requestGroupDeletion,
    setBulkRole,
    retryFilterLoad: filterPreference.retryLoad,
    retryFilterSave: filterPreference.retrySave,
    someFilteredGroupsSelected,
    toggleFilteredSelection,
    closeDeleteDialog,
    confirmDelete,
  };
}
