import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useProfileCatalogAccess } from "../../contexts/profileCatalogAccess";
import { useCatalogFilterPreferences } from "../../hooks/useCatalogFilterPreferences";
import { normalizeFilterText } from "../../utils/normalizeFilterText";
import {
  deleteProfileRole,
  getProfileCatalog,
  setProfileRoleActive,
  setProfileRoles,
} from "../../services/admin/profiles/profileAuditorsService";
import { PROFILE_AUDITOR_ROLE_OPTIONS } from "./profileAuditorOptions";

export function useProfileAuditorsPage() {
  const [profiles, setProfiles] = useState([]);
  const filterPreference = useCatalogFilterPreferences({
    context: "profiles",
    initialFilters: { filter: "", statusFilter: "all", roleFilter: "all" },
  });
  const filter = filterPreference.filters.filter ?? "";
  const statusFilter = filterPreference.filters.statusFilter ?? "all";
  const roleFilter = filterPreference.filters.roleFilter ?? "all";
  const [selectedProfileCodes, setSelectedProfileCodes] = useState([]);
  const [bulkRole, setBulkRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [profileToDelete, setProfileToDelete] = useState(null);
  const access = useProfileCatalogAccess();
  const navigate = useNavigate();

  const loadProfiles = useCallback(async () => {
    setError("");
    try {
      setProfiles(await getProfileCatalog());
    } catch (loadError) {
      setError(loadError.message || "Não foi possível carregar os perfis do Tasy.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(loadProfiles);
  }, [loadProfiles]);

  useEffect(() => {
    if (!access.loading && access.access && !access.access.canManage) {
      navigate("/", { replace: true });
    }
  }, [access.access, access.loading, navigate]);

  const visibleProfiles = useMemo(() => {
    const normalizedFilter = normalizeFilterText(filter);
    return profiles.filter((profile) => {
      const matchesText =
        !normalizedFilter ||
        profile.description.toLocaleLowerCase("pt-BR").includes(normalizedFilter) ||
        String(profile.profileCode).includes(normalizedFilter);
      const matchesStatus = statusFilter === "all" || profile.status === statusFilter;
      const matchesRole =
        roleFilter === "all" ||
        (roleFilter === "none" ? !profile.role : profile.role === roleFilter);
      return matchesText && matchesStatus && matchesRole;
    });
  }, [filter, profiles, roleFilter, statusFilter]);

  const selectedProfile =
    selectedProfileCodes.length === 1
      ? profiles.find((profile) => profile.profileCode === selectedProfileCodes[0]) || null
      : null;
  const selectedProfiles = profiles.filter((profile) =>
    selectedProfileCodes.includes(profile.profileCode),
  );
  const canApplyRole =
    selectedProfiles.length > 0 && selectedProfiles.every((profile) => profile.eligible);
  const selectableCodes = visibleProfiles
    .filter((profile) => profile.eligible)
    .map((profile) => profile.profileCode);
  const selectedSelectableCount = selectableCodes.filter((code) =>
    selectedProfileCodes.includes(code),
  ).length;
  const allVisibleSelected =
    selectableCodes.length > 0 && selectedSelectableCount === selectableCodes.length;
  const someVisibleSelected = selectedSelectableCount > 0;

  function toggleProfile(profileCode) {
    setSelectedProfileCodes((current) =>
      current.includes(profileCode)
        ? current.filter((code) => code !== profileCode)
        : [...current, profileCode],
    );
  }

  function toggleVisibleProfiles(checked) {
    setSelectedProfileCodes((current) => {
      const next = new Set(current);
      selectableCodes.forEach((code) => (checked ? next.add(code) : next.delete(code)));
      return [...next];
    });
  }

  function updateFilter(name, value) {
    filterPreference.setFilters((current) => ({ ...current, [name]: value }));
  }

  async function applyRoleToSelected() {
    if (!bulkRole || !canApplyRole) return;
    const roleName = PROFILE_AUDITOR_ROLE_OPTIONS.find(([value]) => value === bulkRole)?.[1];
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const result = await setProfileRoles(selectedProfileCodes, bulkRole);
      setFeedback(`Papel “${roleName}” aplicado a ${result.updatedCount} perfil(is).`);
      setSelectedProfileCodes([]);
      setBulkRole("");
      await loadProfiles();
      await access.refreshAccess();
    } catch (actionError) {
      setError(actionError.message || "Não foi possível aplicar o papel aos perfis selecionados.");
    } finally {
      setBusy(false);
    }
  }

  async function changeSelectedStatus(active) {
    if (!selectedProfile) return;
    if (active && !selectedProfile.role) {
      setError("Selecione um papel no cabeçalho para reativar este perfil.");
      return;
    }
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      await setProfileRoleActive(selectedProfile.profileCode, active, selectedProfile.role);
      setFeedback(
        `Configuração do perfil “${selectedProfile.description}” ${active ? "reativada" : "inativada"}.`,
      );
      setSelectedProfileCodes([]);
      await loadProfiles();
      await access.refreshAccess();
    } catch (actionError) {
      setError(actionError.message || "Não foi possível alterar a situação do perfil.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!profileToDelete) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      await deleteProfileRole(profileToDelete.profileCode);
      setFeedback(`Configuração do perfil “${profileToDelete.description}” excluída.`);
      setProfileToDelete(null);
      setSelectedProfileCodes([]);
      await loadProfiles();
      await access.refreshAccess();
    } catch (actionError) {
      setError(actionError.message || "Não foi possível excluir a configuração do perfil.");
    } finally {
      setBusy(false);
    }
  }

  return {
    allVisibleSelected,
    applyRoleToSelected,
    bulkRole,
    canApplyRole,
    busy,
    changeSelectedStatus,
    confirmDelete,
    error,
    feedback,
    filter,
    filterPreferenceLoadError: filterPreference.loadError,
    filterPreferenceSaveError: filterPreference.saveError,
    filterPreferenceSaving: filterPreference.isSaving,
    loading,
    profiles,
    profileToDelete,
    roleFilter,
    refreshProfiles: loadProfiles,
    selectedProfile,
    selectedProfileCodes,
    setBulkRole,
    retryFilterLoad: filterPreference.retryLoad,
    retryFilterSave: filterPreference.retrySave,
    setFilter: (value) => updateFilter("filter", value),
    setProfileToDelete,
    setRoleFilter: (value) => updateFilter("roleFilter", value),
    setStatusFilter: (value) => updateFilter("statusFilter", value),
    someVisibleSelected,
    statusFilter,
    toggleProfile,
    toggleVisibleProfiles,
    visibleProfiles,
  };
}
