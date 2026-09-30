import { useEffect, useRef, useState } from "react";

import { getAuditTablePreference } from "../services/auditTablePreferencesService";
import {
  DEFAULT_AUDIT_MULTI_SORT,
  normalizeAuditMultiSort,
} from "../components/auditTable/auditMultiSort";

const DEFAULT_ORIGIN = {
  source: "system",
  found: false,
  updatedBy: null,
  updatedAt: null,
};

function useAuditTableMultiSortPreference({ enabled, visibleColumnIds }) {
  const [criteria, setCriteria] = useState(DEFAULT_AUDIT_MULTI_SORT);
  const [preferenceOrigin, setPreferenceOrigin] = useState(DEFAULT_ORIGIN);
  const [isLoadingPreference, setIsLoadingPreference] = useState(true);
  const [preferenceLoadError, setPreferenceLoadError] = useState("");
  const visibleColumnIdsRef = useRef(visibleColumnIds);

  useEffect(() => {
    visibleColumnIdsRef.current = visibleColumnIds;
  }, [visibleColumnIds]);

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;

    getAuditTablePreference("multi_sort", "auto")
      .then((result) => {
        if (!active) return;
        setCriteria(
          result.found
            ? normalizeAuditMultiSort(result.preference, visibleColumnIdsRef.current)
            : [...DEFAULT_AUDIT_MULTI_SORT],
        );
        setPreferenceOrigin(result);
      })
      .catch((error) => {
        if (active) {
          setPreferenceLoadError(error.message || "Não foi possível carregar a ordenação.");
        }
      })
      .finally(() => {
        if (active) setIsLoadingPreference(false);
      });

    return () => {
      active = false;
    };
  }, [enabled]);

  function activatePreference(result) {
    const nextCriteria = result.found
      ? normalizeAuditMultiSort(result.preference, visibleColumnIdsRef.current)
      : [...DEFAULT_AUDIT_MULTI_SORT];
    setCriteria(nextCriteria);
    setPreferenceOrigin(result);
    setPreferenceLoadError("");
    return nextCriteria;
  }

  return {
    criteria,
    setCriteria,
    preferenceOrigin,
    isLoadingPreference,
    preferenceLoadError,
    activatePreference,
  };
}

export default useAuditTableMultiSortPreference;
