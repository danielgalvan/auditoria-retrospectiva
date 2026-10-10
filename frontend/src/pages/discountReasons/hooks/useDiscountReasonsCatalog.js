import { useCallback, useEffect, useRef, useState } from "react";

import {
  getDiscountReasonCatalog,
  updateDiscountReason,
  updateDiscountReasonsBulk,
} from "../../../services/admin/catalogs/discountReasonsCatalogService";

export function useDiscountReasonsCatalog(motiveType, title) {
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busySequence, setBusySequence] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const requestVersionRef = useRef(0);

  const loadCatalog = useCallback(
    async (showLoading = true) => {
      const requestVersion = ++requestVersionRef.current;
      if (showLoading) setLoading(true);
      setError("");
      try {
        const reasons = await getDiscountReasonCatalog(motiveType);
        if (requestVersion === requestVersionRef.current) setCatalog(reasons);
      } catch (loadError) {
        if (requestVersion === requestVersionRef.current) {
          setError(
            loadError.message || `Não foi possível carregar ${title.toLocaleLowerCase("pt-BR")}.`,
          );
        }
      } finally {
        if (requestVersion === requestVersionRef.current && showLoading) setLoading(false);
      }
    },
    [motiveType, title],
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) return loadCatalog();
      return undefined;
    });
    return () => {
      active = false;
      requestVersionRef.current += 1;
    };
  }, [loadCatalog]);

  const changeReason = useCallback(
    async (reason, changes) => {
      setBusySequence(reason.sequence);
      setError("");
      setFeedback("");
      try {
        await updateDiscountReason(motiveType, reason.sequence, {
          active: changes.active ?? reason.active,
          requires_opinion: changes.requiresOpinion ?? reason.requiresOpinion,
          ...(Object.hasOwn(changes, "opinion") ? { opinion: changes.opinion } : {}),
        });
        setFeedback(`Motivo ${reason.sequence} atualizado.`);
        await loadCatalog(false);
      } catch (saveError) {
        setError(saveError.message || "Não foi possível salvar o motivo.");
      } finally {
        setBusySequence(null);
      }
    },
    [loadCatalog, motiveType],
  );

  const applyBulkChanges = useCallback(
    async (sequences, changes) => {
      if (!sequences.length || !Object.keys(changes).length) return;
      setBulkBusy(true);
      setError("");
      setFeedback("");
      try {
        const result = await updateDiscountReasonsBulk(motiveType, sequences, changes);
        setFeedback(`${result.updatedCount} motivo(s) atualizado(s).`);
        await loadCatalog(false);
        return true;
      } catch (saveError) {
        setError(saveError.message || "Não foi possível atualizar os motivos selecionados.");
        return false;
      } finally {
        setBulkBusy(false);
      }
    },
    [loadCatalog, motiveType],
  );

  return {
    catalog,
    loading,
    busySequence,
    bulkBusy,
    error,
    feedback,
    loadCatalog,
    changeReason,
    applyBulkChanges,
  };
}

export default useDiscountReasonsCatalog;
