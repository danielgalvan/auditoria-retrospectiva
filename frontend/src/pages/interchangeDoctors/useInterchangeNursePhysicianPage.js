import { useCallback, useEffect, useMemo, useState } from "react";

import { useCatalogFilterPreferences } from "../../hooks/useCatalogFilterPreferences";
import { normalizeFilterText } from "../../utils/normalizeFilterText";
import {
  getInterchangeNursePhysicianLinks,
  setInterchangeNursePhysicianLink,
} from "../../services/interchange/doctors/interchangeDoctorsService";

const INITIAL_FILTERS = {
  nurseFilter: "",
  doctorFilter: "",
  activeFilter: "all",
};

export function useInterchangeNursePhysicianPage(teamMembers = []) {
  const {
    filters,
    setFilters,
    loadError: filterPreferenceLoadError,
    saveError: filterPreferenceSaveError,
    isSaving: filterPreferenceSaving,
    retryLoad: retryFilterLoad,
    retrySave: retryFilterSave,
  } = useCatalogFilterPreferences({
    context: "interchange_nurse_physician",
    initialFilters: INITIAL_FILTERS,
  });
  const nurseFilter = filters.nurseFilter ?? "";
  const doctorFilter = filters.doctorFilter ?? "";
  const activeFilter = filters.activeFilter ?? "all";
  const [links, setLinks] = useState([]);
  const [busyNurseSequences, setBusyNurseSequences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const loadLinks = useCallback(async () => {
    setError("");
    try {
      setLinks(await getInterchangeNursePhysicianLinks());
    } catch (loadError) {
      setError(loadError.message || "Não foi possível carregar os vínculos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(loadLinks);
  }, [loadLinks]);

  const updateFilter = useCallback(
    (name, value) => {
      setFilters((current) => ({ ...current, [name]: value }));
    },
    [setFilters],
  );
  const clearFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
  }, [setFilters]);

  const visibleNurses = useMemo(() => {
    const normalizedNurseFilter = normalizeFilterText(nurseFilter);
    const normalizedDoctorFilter = normalizeFilterText(doctorFilter);
    const linksByNurse = new Map(links.map((link) => [String(link.nurseMemberSequence), link]));

    return teamMembers
      .filter((member) => member.role === "Enfermagem")
      .map((nurse) => {
        const link = linksByNurse.get(String(nurse.code)) || {
          nurseMemberSequence: String(nurse.code),
          doctorMemberSequence: null,
          doctorName: null,
          doctorUsername: null,
          active: false,
        };
        const doctor = teamMembers.find(
          (member) => String(member.code) === String(link.doctorMemberSequence),
        );
        const nurseText = `${nurse.name} ${nurse.username || ""}`.toLocaleLowerCase("pt-BR");
        const doctorText =
          `${doctor?.name || link.doctorName || ""} ${doctor?.username || link.doctorUsername || ""}`.toLocaleLowerCase(
            "pt-BR",
          );
        const matchesNurse = nurseText.includes(normalizedNurseFilter);
        const matchesDoctor = doctorText.includes(normalizedDoctorFilter);
        const matchesActive =
          activeFilter === "all" || (activeFilter === "active" ? link.active : !link.active);

        return { nurse, link, doctor, matchesNurse, matchesDoctor, matchesActive };
      })
      .filter((row) => row.matchesNurse && row.matchesDoctor && row.matchesActive);
  }, [activeFilter, doctorFilter, links, nurseFilter, teamMembers]);

  const hasActiveFilters = Boolean(nurseFilter || doctorFilter) || activeFilter !== "all";

  const updateLink = useCallback(
    async (nurse, doctorSequence, active) => {
      const nurseSequence = String(nurse.code);
      const doctorMemberSequence = doctorSequence || null;
      const nextActive = Boolean(active && doctorMemberSequence);
      const previousLink = links.find(
        (link) => String(link.nurseMemberSequence) === nurseSequence,
      ) || {
        nurseMemberSequence: nurseSequence,
        doctorMemberSequence: null,
        doctorName: null,
        doctorUsername: null,
        active: false,
      };
      const selectedDoctor = teamMembers.find(
        (member) => String(member.code) === String(doctorMemberSequence),
      );
      const nextLink = {
        nurseMemberSequence: nurseSequence,
        doctorMemberSequence,
        doctorName: selectedDoctor?.name || null,
        doctorUsername: selectedDoctor?.username || null,
        active: nextActive,
      };

      setLinks((current) => {
        const existing = current.some((link) => String(link.nurseMemberSequence) === nurseSequence);
        return existing
          ? current.map((link) =>
              String(link.nurseMemberSequence) === nurseSequence ? nextLink : link,
            )
          : [...current, nextLink];
      });
      setBusyNurseSequences((current) => [...new Set([...current, nurseSequence])]);
      setError("");
      setFeedback("");

      try {
        await setInterchangeNursePhysicianLink(nurseSequence, doctorMemberSequence, nextActive);
        setFeedback(`Vínculo de ${nurse.name} atualizado.`);
      } catch (saveError) {
        setLinks((current) => {
          const existing = current.some(
            (link) => String(link.nurseMemberSequence) === nurseSequence,
          );
          return existing
            ? current.map((link) =>
                String(link.nurseMemberSequence) === nurseSequence ? previousLink : link,
              )
            : current;
        });
        setError(saveError.message || "Não foi possível salvar o vínculo.");
      } finally {
        setBusyNurseSequences((current) =>
          current.filter((sequence) => sequence !== nurseSequence),
        );
      }
    },
    [links, teamMembers],
  );

  return {
    activeFilter,
    busyNurseSequences,
    clearFilters,
    doctorFilter,
    error,
    feedback,
    filterPreferenceLoadError,
    filterPreferenceSaveError,
    filterPreferenceSaving,
    hasActiveFilters,
    loadLinks,
    loading,
    nurseFilter,
    retryFilterLoad,
    retryFilterSave,
    setActiveFilter: (value) => updateFilter("activeFilter", value),
    setDoctorFilter: (value) => updateFilter("doctorFilter", value),
    setNurseFilter: (value) => updateFilter("nurseFilter", value),
    updateLink,
    visibleNurses,
  };
}
