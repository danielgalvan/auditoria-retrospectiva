import { useCallback, useEffect, useState } from "react";

import {
  getTissGlosaReasonCatalog,
  updateTissGlosaReasonsBulk,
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

  const setEnabled = useCallback(
    async (sequences, enabled) => {
      if (!sequences.length) return false;
      setSaving(true);
      setError("");
      setFeedback("");
      try {
        const result = await updateTissGlosaReasonsBulk(sequences, enabled);
        setFeedback(
          `${result.updatedCount} motivo(s) ${enabled ? "habilitado(s)" : "desabilitado(s)"}.`,
        );
        await loadCatalog(false);
        return true;
      } catch (saveError) {
        setError(saveError.message || "Não foi possível alterar a habilitação dos motivos.");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [loadCatalog],
  );

  return { catalog, loading, saving, error, feedback, loadCatalog, setEnabled };
}
