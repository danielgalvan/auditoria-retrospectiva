import { useCallback, useEffect, useRef, useState } from "react";

import {
  getCatalogFilterPreference,
  saveCatalogFilterPreference,
} from "../services/admin/catalogs/catalogFilterPreferencesService";

function isFilterObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function errorMessage(error, fallback) {
  return error?.message || fallback;
}

/** Carrega e salva automaticamente os filtros pessoais de uma tela de Cadastros. */
export function useCatalogFilterPreferences({
  context,
  classificationSequence = null,
  initialFilters = {},
  enabled = true,
  debounceMs = 500,
} = {}) {
  const preferenceKey = `${context}:${classificationSequence ?? ""}`;
  const initialFiltersKey = JSON.stringify(initialFilters);

  const [filters, setFiltersState] = useState(initialFilters);
  const filtersRef = useRef(filters);
  const [isLoading, setIsLoading] = useState(enabled);
  const [loadedPreferenceKey, setLoadedPreferenceKey] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveAttempt, setSaveAttempt] = useState(0);
  const preferenceLoading = enabled && (isLoading || loadedPreferenceKey !== preferenceKey);

  const activePreferenceKeyRef = useRef(preferenceKey);
  const loadedPreferenceKeyRef = useRef(null);
  const loadInProgressKeyRef = useRef(null);
  const dirtyRef = useRef(false);
  const changeVersionRef = useRef(0);
  const saveQueueRef = useRef(Promise.resolve());
  const pendingSavesRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const key = preferenceKey;
    const sameContext = loadedPreferenceKeyRef.current === key;
    const preserveChanges = sameContext && dirtyRef.current;
    const defaults = JSON.parse(initialFiltersKey || "{}");

    activePreferenceKeyRef.current = key;
    loadInProgressKeyRef.current = key;
    loadedPreferenceKeyRef.current = key;
    if (!preserveChanges) {
      dirtyRef.current = false;
      filtersRef.current = defaults;
    }

    let nextLoadError = "";
    Promise.resolve()
      .then(() => {
        if (!active) return null;
        setIsLoading(enabled);
        setLoadedPreferenceKey(null);
        setLoadError("");
        setSaveError("");
        if (!preserveChanges) {
          setHasUnsavedChanges(false);
          setFiltersState(defaults);
        }
        return enabled ? getCatalogFilterPreference(context, classificationSequence) : null;
      })
      .then((result) => {
        if (!active || !enabled || activePreferenceKeyRef.current !== key || !result) {
          return;
        }
        if (!dirtyRef.current) {
          const nextFilters =
            result?.found && isFilterObject(result.filters) ? result.filters : defaults;
          filtersRef.current = nextFilters;
          setFiltersState(nextFilters);
        }
      })
      .catch((error) => {
        if (active && activePreferenceKeyRef.current === key) {
          nextLoadError = errorMessage(error, "Não foi possível restaurar os filtros salvos.");
        }
      })
      .finally(() => {
        if (active && activePreferenceKeyRef.current === key) {
          if (loadInProgressKeyRef.current === key) {
            loadInProgressKeyRef.current = null;
          }
          setLoadError(nextLoadError);
          setIsLoading(false);
          setLoadedPreferenceKey(key);
        }
      });

    return () => {
      active = false;
    };
  }, [context, classificationSequence, enabled, initialFiltersKey, loadAttempt, preferenceKey]);

  const setFilters = useCallback((nextValue) => {
    const resolvedValue =
      typeof nextValue === "function" ? nextValue(filtersRef.current) : nextValue;
    if (!isFilterObject(resolvedValue)) {
      throw new TypeError("Os filtros devem ser atualizados com um objeto.");
    }
    if (JSON.stringify(resolvedValue) === JSON.stringify(filtersRef.current)) return;

    filtersRef.current = resolvedValue;
    dirtyRef.current = true;
    changeVersionRef.current += 1;
    setFiltersState(resolvedValue);
    setHasUnsavedChanges(true);
    setSaveError("");
  }, []);

  useEffect(() => {
    if (
      !enabled ||
      !hasUnsavedChanges ||
      preferenceLoading ||
      loadInProgressKeyRef.current === preferenceKey ||
      loadedPreferenceKey !== preferenceKey
    ) {
      return undefined;
    }

    const key = preferenceKey;
    const version = changeVersionRef.current;
    const filtersToSave = filters;
    const timer = window.setTimeout(
      () => {
        pendingSavesRef.current += 1;
        setIsSaving(true);

        const saveTask = saveQueueRef.current
          .catch(() => undefined)
          .then(async () => {
            if (activePreferenceKeyRef.current !== key) return false;
            await saveCatalogFilterPreference(context, filtersToSave, classificationSequence);
            return true;
          });

        saveQueueRef.current = saveTask.catch(() => undefined);
        saveTask
          .then((saved) => {
            if (
              saved &&
              mountedRef.current &&
              activePreferenceKeyRef.current === key &&
              changeVersionRef.current === version
            ) {
              dirtyRef.current = false;
              setHasUnsavedChanges(false);
              setSaveError("");
            }
          })
          .catch((error) => {
            if (
              mountedRef.current &&
              activePreferenceKeyRef.current === key &&
              changeVersionRef.current === version
            ) {
              setSaveError(errorMessage(error, "Não foi possível salvar os filtros."));
            }
          })
          .finally(() => {
            pendingSavesRef.current -= 1;
            if (mountedRef.current) {
              setIsSaving(pendingSavesRef.current > 0);
            }
          });
      },
      Math.max(0, debounceMs),
    );

    return () => window.clearTimeout(timer);
  }, [
    classificationSequence,
    context,
    debounceMs,
    enabled,
    filters,
    hasUnsavedChanges,
    preferenceLoading,
    loadedPreferenceKey,
    preferenceKey,
    saveAttempt,
  ]);

  const retryLoad = useCallback(() => setLoadAttempt((attempt) => attempt + 1), []);
  const retrySave = useCallback(() => {
    if (!dirtyRef.current) return;
    setSaveError("");
    setSaveAttempt((attempt) => attempt + 1);
  }, []);

  return {
    filters,
    setFilters,
    isLoading: preferenceLoading,
    isSaving,
    hasUnsavedChanges,
    loadError,
    saveError,
    retryLoad,
    retrySave,
  };
}

export default useCatalogFilterPreferences;
