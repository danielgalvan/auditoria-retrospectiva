import { useCallback, useEffect, useState } from "react";

import {
  getAdvanceAuditGuides,
  saveAdvanceAuditItemDecision,
  setAdvanceAuditOccurrenceStatus,
  undoAdvanceAuditItemDecision,
} from "../../../services/audit/context/auditAuthorizationsService";

const EMPTY_ADVANCE_AUDIT_DATA = { guides: [], items: [], occurrences: [] };

function useAdvanceAuditGuides({ auditNumber, transactionId, isReadOnly }) {
  const [result, setResult] = useState({
    contextKey: "",
    reloadVersion: -1,
    data: EMPTY_ADVANCE_AUDIT_DATA,
    error: "",
  });
  const [reloadVersion, setReloadVersion] = useState(0);
  const [itemActionId, setItemActionId] = useState("");
  const [occurrenceActionId, setOccurrenceActionId] = useState("");
  const [actionError, setActionError] = useState("");
  const contextKey = auditNumber && transactionId ? `${auditNumber}:${transactionId}` : "";
  const hasCurrentResult =
    Boolean(contextKey) &&
    result.contextKey === contextKey &&
    result.reloadVersion === reloadVersion;
  const data = hasCurrentResult ? result.data : EMPTY_ADVANCE_AUDIT_DATA;
  const isLoading = Boolean(contextKey) && !hasCurrentResult;
  const error = hasCurrentResult ? result.error : "";

  useEffect(() => {
    if (!contextKey) return undefined;
    let isCurrent = true;

    getAdvanceAuditGuides(auditNumber, transactionId)
      .then((loadedData) => {
        if (isCurrent) {
          setResult({
            contextKey,
            reloadVersion,
            data: loadedData || EMPTY_ADVANCE_AUDIT_DATA,
            error: "",
          });
        }
      })
      .catch((loadError) => {
        if (isCurrent) {
          setResult({
            contextKey,
            reloadVersion,
            data: EMPTY_ADVANCE_AUDIT_DATA,
            error:
              loadError.message || "Não foi possível carregar as guias da auditoria antecipada.",
          });
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [contextKey, reloadVersion, auditNumber, transactionId]);

  const refreshGuides = useCallback(async () => {
    const loadedData = await getAdvanceAuditGuides(auditNumber, transactionId);
    const refreshedData = loadedData || EMPTY_ADVANCE_AUDIT_DATA;
    setResult({ contextKey, reloadVersion, data: refreshedData, error: "" });
    return refreshedData;
  }, [auditNumber, contextKey, reloadVersion, transactionId]);

  const openItemDecision = useCallback(
    async (item) => {
      if (isReadOnly || !transactionId) return null;
      setActionError("");
      setItemActionId(String(item.id));
      try {
        const refreshedData = await refreshGuides();
        const currentItem = refreshedData.items.find(
          (candidate) =>
            String(candidate.id) === String(item.id) &&
            String(candidate.guideSequence) === String(item.guideSequence) &&
            candidate.sourceType === item.sourceType,
        );
        const currentGuide = refreshedData.guides.find(
          (candidate) => String(candidate.sequence) === String(item.guideSequence),
        );
        if (!currentItem || !currentGuide) {
          setActionError("Não foi possível localizar o item atualizado na guia.");
          return null;
        }
        if (currentGuide.authorizedAt && String(currentGuide.status) !== "2") {
          setActionError("A guia já foi autorizada e não aceita alteração das decisões dos itens.");
          return null;
        }
        return currentItem;
      } catch (loadError) {
        setActionError(loadError.message || "Não foi possível atualizar os dados do item da guia.");
        throw loadError;
      } finally {
        setItemActionId("");
      }
    },
    [isReadOnly, refreshGuides, transactionId],
  );

  const saveItemDecision = useCallback(
    async (item, details) => {
      if (isReadOnly || !transactionId) return;
      setActionError("");
      setItemActionId(String(item.id));
      try {
        await saveAdvanceAuditItemDecision(auditNumber, transactionId, item, details);
        try {
          await refreshGuides();
        } catch {
          setReloadVersion((version) => version + 1);
        }
      } catch (saveError) {
        setActionError(
          saveError.message || "Não foi possível registrar a decisão do item da guia.",
        );
        throw saveError;
      } finally {
        setItemActionId("");
      }
    },
    [auditNumber, isReadOnly, refreshGuides, transactionId],
  );

  const undoItemDecision = useCallback(
    async (item) => {
      if (isReadOnly || !transactionId) return;
      setActionError("");
      setItemActionId(String(item.id));
      try {
        await undoAdvanceAuditItemDecision(auditNumber, transactionId, item);
        try {
          await refreshGuides();
        } catch {
          setReloadVersion((version) => version + 1);
        }
      } catch (undoError) {
        setActionError(undoError.message || "Não foi possível desfazer a decisão do item da guia.");
      } finally {
        setItemActionId("");
      }
    },
    [auditNumber, isReadOnly, refreshGuides, transactionId],
  );

  const toggleOccurrence = useCallback(
    async (item, occurrence, active) => {
      if (isReadOnly || !transactionId) return;
      setOccurrenceActionId(`${occurrence.type}:${occurrence.id}`);
      try {
        await setAdvanceAuditOccurrenceStatus(auditNumber, transactionId, item, occurrence, active);
        setReloadVersion((version) => version + 1);
      } finally {
        setOccurrenceActionId("");
      }
    },
    [auditNumber, isReadOnly, transactionId],
  );

  return {
    data,
    isLoading,
    error,
    itemActions: {
      isReadOnly,
      actionError,
      onDismissActionError: () => setActionError(""),
      onOpenDecision: openItemDecision,
      onSaveDecision: saveItemDecision,
      onUndoDecision: undoItemDecision,
      onToggleOccurrence: toggleOccurrence,
      itemActionInProgress: itemActionId,
      occurrenceActionInProgress: occurrenceActionId,
    },
  };
}

export default useAdvanceAuditGuides;
