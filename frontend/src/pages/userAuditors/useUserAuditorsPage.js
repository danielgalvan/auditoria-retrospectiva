import { useCallback, useEffect, useMemo, useState } from "react";

import { useCatalogFilterPreferences } from "../../hooks/useCatalogFilterPreferences";
import {
  clearUserAuditorRoles,
  getUserAuditorCatalog,
  setUserAuditorRoles,
} from "../../services/admin/profiles/userAuditorsService";
import { normalizeFilterText } from "../../utils/normalizeFilterText";
import { PROFILE_AUDITOR_ROLE_OPTIONS } from "../profileAuditors/profileAuditorOptions";

export function useUserAuditorsPage() {
  const [users, setUsers] = useState([]);
  const {
    filters,
    setFilters,
    loadError: filterPreferenceLoadError,
    saveError: filterPreferenceSaveError,
    isSaving: filterPreferenceSaving,
    retryLoad: retryFilterLoad,
    retrySave: retryFilterSave,
  } = useCatalogFilterPreferences({
    context: "user_auditors",
    initialFilters: { filter: "", roleFilter: "all" },
  });
  const filter = filters.filter ?? "";
  const roleFilter = filters.roleFilter ?? "all";
  const [selectedUsernames, setSelectedUsernames] = useState([]);
  const [bulkRole, setBulkRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const updateFilter = useCallback(
    (name, value) => {
      setFilters((current) => ({ ...current, [name]: value }));
    },
    [setFilters],
  );

  const loadUsers = useCallback(async () => {
    setError("");
    try {
      setUsers(await getUserAuditorCatalog());
    } catch (loadError) {
      setError(loadError.message || "Não foi possível carregar os usuários elegíveis.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(loadUsers);
  }, [loadUsers]);

  const visibleUsers = useMemo(() => {
    const normalizedFilter = normalizeFilterText(filter);
    return users.filter((user) => {
      const matchesText =
        !normalizedFilter ||
        normalizeFilterText(user.username).includes(normalizedFilter) ||
        normalizeFilterText(user.name).includes(normalizedFilter);
      const matchesRole =
        roleFilter === "all" || (roleFilter === "none" ? !user.role : user.role === roleFilter);
      return matchesText && matchesRole;
    });
  }, [filter, roleFilter, users]);

  const selectedUsers = users.filter((user) => selectedUsernames.includes(user.username));
  const canApplyRole = selectedUsers.length > 0 && selectedUsers.every((user) => user.eligible);
  const usersWithRoleSelected = selectedUsers.filter((user) => user.role);
  const selectableUsernames = visibleUsers
    .filter((user) => user.eligible)
    .map((user) => user.username);
  const selectedVisibleCount = selectableUsernames.filter((username) =>
    selectedUsernames.includes(username),
  ).length;
  const allVisibleSelected =
    selectableUsernames.length > 0 && selectedVisibleCount === selectableUsernames.length;
  const someVisibleSelected = selectedVisibleCount > 0;

  function toggleUser(username) {
    setSelectedUsernames((current) =>
      current.includes(username)
        ? current.filter((selected) => selected !== username)
        : [...current, username],
    );
  }

  function toggleVisibleUsers(checked) {
    setSelectedUsernames((current) => {
      const next = new Set(current);
      selectableUsernames.forEach((username) =>
        checked ? next.add(username) : next.delete(username),
      );
      return [...next];
    });
  }

  async function applyRoleToSelected() {
    if (!bulkRole || !canApplyRole) return;
    const roleName = PROFILE_AUDITOR_ROLE_OPTIONS.find(([value]) => value === bulkRole)?.[1];
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const result = await setUserAuditorRoles(selectedUsernames, bulkRole);
      setFeedback(`Papel “${roleName}” aplicado a ${result.updatedCount} usuário(s).`);
      setSelectedUsernames([]);
      setBulkRole("");
      await loadUsers();
    } catch (actionError) {
      setError(actionError.message || "Não foi possível aplicar o papel aos usuários.");
    } finally {
      setBusy(false);
    }
  }

  async function clearRoleFromSelected() {
    if (usersWithRoleSelected.length === 0) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const usernames = usersWithRoleSelected.map((user) => user.username);
      const result = await clearUserAuditorRoles(usernames);
      setFeedback(`Papel removido de ${result.deletedCount} usuário(s).`);
      setSelectedUsernames([]);
      await loadUsers();
    } catch (actionError) {
      setError(actionError.message || "Não foi possível remover os papéis selecionados.");
    } finally {
      setBusy(false);
    }
  }

  return {
    allVisibleSelected,
    applyRoleToSelected,
    bulkRole,
    busy,
    canApplyRole,
    clearRoleFromSelected,
    error,
    feedback,
    filter,
    filterPreferenceLoadError,
    filterPreferenceSaveError,
    filterPreferenceSaving,
    loading,
    loadUsers,
    roleFilter,
    selectedUsernames,
    setBulkRole,
    retryFilterLoad,
    retryFilterSave,
    setFilter: (value) => updateFilter("filter", value),
    setRoleFilter: (value) => updateFilter("roleFilter", value),
    someVisibleSelected,
    toggleUser,
    toggleVisibleUsers,
    users,
    usersWithRoleSelected,
    visibleUsers,
  };
}
