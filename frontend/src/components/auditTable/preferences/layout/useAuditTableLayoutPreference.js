import { useEffect, useState } from "react";

import { getDefaultAuditColumnLayout, normalizeAuditColumnLayout } from "../../auditColumns";
import { getAuditTablePreference } from "../../../../services/audit/preferences/auditTablePreferencesService";

const DEFAULT_ORIGIN = {
  source: "system",
  found: false,
  updatedBy: null,
  updatedAt: null,
};

function useAuditTableLayoutPreference() {
  const [columnLayout, setColumnLayout] = useState(getDefaultAuditColumnLayout);
  const [preferenceOrigin, setPreferenceOrigin] = useState(DEFAULT_ORIGIN);
  const [isLoadingPreference, setIsLoadingPreference] = useState(true);
  const [preferenceLoadError, setPreferenceLoadError] = useState("");

  useEffect(() => {
    let active = true;

    getAuditTablePreference("layout", "auto")
      .then((result) => {
        if (!active) return;
        setColumnLayout(
          result.found
            ? normalizeAuditColumnLayout(result.preference)
            : getDefaultAuditColumnLayout(),
        );
        setPreferenceOrigin(result);
      })
      .catch((error) => {
        if (active)
          setPreferenceLoadError(error.message || "Não foi possível carregar a preferência.");
      })
      .finally(() => {
        if (active) setIsLoadingPreference(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function activatePreference(result) {
    const nextLayout = result.found
      ? normalizeAuditColumnLayout(result.preference)
      : getDefaultAuditColumnLayout();
    setColumnLayout(nextLayout);
    setPreferenceOrigin(result);
    setPreferenceLoadError("");
    return nextLayout;
  }

  function updateColumnWidth(columnId, width, measuredColumnWidths = {}) {
    setColumnLayout((current) => ({
      ...current,
      columnWidths: { ...measuredColumnWidths, ...current.columnWidths, [columnId]: width },
    }));
  }

  return {
    columnLayout,
    setColumnLayout,
    preferenceOrigin,
    isLoadingPreference,
    preferenceLoadError,
    activatePreference,
    updateColumnWidth,
  };
}

export default useAuditTableLayoutPreference;
