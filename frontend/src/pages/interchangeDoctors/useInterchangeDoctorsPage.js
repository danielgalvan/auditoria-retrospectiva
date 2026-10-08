import { useCallback, useEffect, useMemo, useState } from "react";

import {
  getInterchangeDoctorCatalog,
  setInterchangeDoctorActive,
  setInterchangeDoctorRoles,
} from "../../services/interchangeDoctorsService";
import { useCatalogFilterPreferences } from "../../hooks/useCatalogFilterPreferences";
import { GROUP_AUDITOR_ROLE_OPTIONS } from "../groupClassifications/groupAuditorOptions";

const INITIAL_FILTERS = {
  nameFilter: "",
  usernameFilter: "",
  roleFilter: "all",
  tasyStatusFilter: "all",
  activeFilter: "all",
};

export function useInterchangeDoctorsPage() {
  const [doctors, setDoctors] = useState([]);
  const filterPreference = useCatalogFilterPreferences({
    context: "interchange_doctors",
    initialFilters: INITIAL_FILTERS,
  });
  const nameFilter = filterPreference.filters.nameFilter ?? "";
  const usernameFilter = filterPreference.filters.usernameFilter ?? "";
  const roleFilter = filterPreference.filters.roleFilter ?? "all";
  const tasyStatusFilter = filterPreference.filters.tasyStatusFilter ?? "all";
  const activeFilter = filterPreference.filters.activeFilter ?? "all";
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [bulkRole, setBulkRole] = useState("");
  const [selectedDoctorCodes, setSelectedDoctorCodes] = useState([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const loadDoctors = useCallback(async () => {
    setError("");
    try {
      setDoctors(await getInterchangeDoctorCatalog());
    } catch (loadError) {
      setError(loadError.message || "Não foi possível carregar os usuários do Tasy.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(loadDoctors);
  }, [loadDoctors]);

  const visibleDoctors = useMemo(() => {
    const normalizedNameFilter = nameFilter.trim().toLocaleLowerCase("pt-BR");
    const normalizedUsernameFilter = usernameFilter.trim().toLocaleLowerCase("pt-BR");
    const selectedRole = GROUP_AUDITOR_ROLE_OPTIONS.find(([value]) => value === roleFilter)?.[1];
    return doctors.filter((doctor) => {
      const nameMatches = doctor.name.toLocaleLowerCase("pt-BR").includes(normalizedNameFilter);
      const usernameMatches = String(doctor.username || "")
        .toLocaleLowerCase("pt-BR")
        .includes(normalizedUsernameFilter);
      const roleMatches =
        roleFilter === "all" ||
        (roleFilter === "none" ? !doctor.role : doctor.role === selectedRole);
      const tasyStatusMatches =
        tasyStatusFilter === "all" ||
        (tasyStatusFilter === "other"
          ? !["A", "I"].includes(doctor.tasyStatus)
          : doctor.tasyStatus === tasyStatusFilter);
      const activeMatches =
        activeFilter === "all" || (activeFilter === "active" ? doctor.active : !doctor.active);

      return nameMatches && usernameMatches && roleMatches && tasyStatusMatches && activeMatches;
    });
  }, [activeFilter, doctors, nameFilter, roleFilter, tasyStatusFilter, usernameFilter]);

  const hasActiveFilters =
    Boolean(nameFilter || usernameFilter) ||
    roleFilter !== "all" ||
    tasyStatusFilter !== "all" ||
    activeFilter !== "all";

  const updateFilter = useCallback(
    (name, value) => {
      filterPreference.setFilters((current) => ({ ...current, [name]: value }));
    },
    [filterPreference.setFilters],
  );
  const clearFilters = useCallback(() => {
    filterPreference.setFilters(INITIAL_FILTERS);
  }, [filterPreference.setFilters]);

  const allVisibleDoctorsSelected =
    visibleDoctors.length > 0 &&
    visibleDoctors.every((doctor) => selectedDoctorCodes.includes(doctor.code));
  const someVisibleDoctorsSelected = visibleDoctors.some((doctor) =>
    selectedDoctorCodes.includes(doctor.code),
  );

  const toggleDoctorSelection = useCallback((code) => {
    setSelectedDoctorCodes((current) =>
      current.includes(code) ? current.filter((selected) => selected !== code) : [...current, code],
    );
  }, []);

  const toggleVisibleDoctorSelection = useCallback(
    (checked) => {
      const visibleCodes = visibleDoctors.map((doctor) => doctor.code);
      setSelectedDoctorCodes((current) =>
        checked
          ? [...new Set([...current, ...visibleCodes])]
          : current.filter((code) => !visibleCodes.includes(code)),
      );
    },
    [visibleDoctors],
  );

  const asyncSetDoctorActive = useCallback(async (doctor, active) => {
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      await setInterchangeDoctorActive(doctor.code, active);
      setDoctors((current) =>
        current.map((item) => (item.code === doctor.code ? { ...item, active } : item)),
      );
      setFeedback(
        `${doctor.name} ${active ? "habilitado no" : "desabilitado do"} relatório de intercâmbio.`,
      );
    } catch (saveError) {
      setError(saveError.message || "Não foi possível alterar a situação do usuário.");
    } finally {
      setBusy(false);
    }
  }, []);

  const applyRoleToSelectedDoctors = useCallback(async () => {
    if (!bulkRole || selectedDoctorCodes.length === 0) return;

    setBulkBusy(true);
    setError("");
    setFeedback("");
    try {
      const result = await setInterchangeDoctorRoles(selectedDoctorCodes, bulkRole);
      const selectedRole = GROUP_AUDITOR_ROLE_OPTIONS.find(([value]) => value === bulkRole)?.[1];
      const updatedCount = result.updatedCount ?? selectedDoctorCodes.length;
      setDoctors((current) =>
        current.map((doctor) =>
          selectedDoctorCodes.includes(doctor.code) ? { ...doctor, role: selectedRole } : doctor,
        ),
      );
      setSelectedDoctorCodes([]);
      setFeedback(`Papel “${selectedRole}” aplicado a ${updatedCount} usuário(s).`);
    } catch (saveError) {
      setError(saveError.message || "Não foi possível alterar o papel dos usuários selecionados.");
    } finally {
      setBulkBusy(false);
    }
  }, [bulkRole, selectedDoctorCodes]);

  return {
    busy,
    bulkBusy,
    bulkRole,
    doctors,
    error,
    feedback,
    nameFilter,
    usernameFilter,
    roleFilter,
    tasyStatusFilter,
    activeFilter,
    hasActiveFilters,
    filterPreferenceLoadError: filterPreference.loadError,
    filterPreferenceSaveError: filterPreference.saveError,
    filterPreferenceSaving: filterPreference.isSaving,
    loading,
    loadDoctors,
    setNameFilter: (value) => updateFilter("nameFilter", value),
    setUsernameFilter: (value) => updateFilter("usernameFilter", value),
    setRoleFilter: (value) => updateFilter("roleFilter", value),
    setTasyStatusFilter: (value) => updateFilter("tasyStatusFilter", value),
    setActiveFilter: (value) => updateFilter("activeFilter", value),
    retryFilterLoad: filterPreference.retryLoad,
    retryFilterSave: filterPreference.retrySave,
    clearFilters,
    setBulkRole,
    selectedDoctorCodes,
    visibleDoctors,
    allVisibleDoctorsSelected,
    someVisibleDoctorsSelected,
    toggleDoctorSelection,
    toggleVisibleDoctorSelection,
    isDoctorSelected: (code) => selectedDoctorCodes.includes(code),
    applyRoleToSelectedDoctors,
    setDoctorActive: asyncSetDoctorActive,
  };
}
