import { useCallback, useEffect, useState } from "react";

import {
  getTissGlosaReasonCatalog,
  updateTissGlosaReasonsBulk,
  updateTissGlosaReasonsOpinionBulk,
} from "../../services/admin/catalogs/tissGlosaReasonsCatalogService";

export function useTissGlosaReasonsCatalog() {
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const loadCatalog = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError("");
    try {
      setCatalog(await getTissGlosaReasonCatalog());
    } catch (loadError) {
      setError(loadError.message || "Não foi possível carregar os motivos TISS.");
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) return loadCatalog();
      return undefined;
    });

    return () => {
      active = false;
    };
  }, [loadCatalog]);

  const saveConfiguration = useCallback(
    async (sequences, update, successMessage, errorMessage) => {
      if (!sequences.length) return false;
      setSaving(true);
      setError("");
      setFeedback("");
      try {
        const result = await update(sequences);
        setFeedback(`${result.updatedCount} motivo(s) ${successMessage}.`);
        await loadCatalog(false);
        return true;
      } catch (saveError) {
        setError(saveError.message || errorMessage);
        return false;
      } finally {
        setSaving(false);
      }
    },
    [loadCatalog],
  );

  const setEnabled = useCallback(
    (sequences, enabled) =>
      saveConfiguration(
        sequences,
        (selectedSequences) => updateTissGlosaReasonsBulk(selectedSequences, enabled),
        enabled ? "habilitado(s)" : "desabilitado(s)",
        "Não foi possível alterar a habilitação dos motivos.",
      ),
    [saveConfiguration],
  );

  const setRequiresOpinion = useCallback(
    (sequences, requiresOpinion) =>
      saveConfiguration(
        sequences,
        (selectedSequences) =>
          updateTissGlosaReasonsOpinionBulk(selectedSequences, requiresOpinion),
        requiresOpinion
          ? "configurado(s) para exigir parecer"
          : "configurado(s) sem exigir parecer",
        "Não foi possível alterar a exigência de parecer dos motivos.",
      ),
    [saveConfiguration],
  );

  return {
    catalog,
    loading,
    saving,
    error,
    feedback,
    loadCatalog,
    setEnabled,
    setRequiresOpinion,
  };
}
