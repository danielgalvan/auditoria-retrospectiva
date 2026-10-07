import { useEffect, useMemo, useRef, useState } from "react";

import {
  getAuditBillingItemChecks,
  updateAuditBillingItemCheck,
} from "../../services/billingItemsService";

export function getBillingItemCheckReference(item) {
  if (item?.procedureParticipantId) return null;
  if (item?.procedureAccountId) {
    return { itemType: "P", sourceId: String(item.procedureAccountId) };
  }
  if (item?.materialAccountId) {
    return { itemType: "M", sourceId: String(item.materialAccountId) };
  }
  return null;
}

function makeItemKey(itemType, sourceId) {
  return `${itemType}:${sourceId}`;
}

export function useAuditItemChecklist(auditNumber, transactionId) {
  const identity = `${auditNumber || ""}:${transactionId || ""}`;
  const identityRef = useRef(identity);
  identityRef.current = identity;
  const [items, setItems] = useState([]);
  const [loadedIdentity, setLoadedIdentity] = useState("");
  const [isRequesting, setIsRequesting] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setIsUpdating(false);
    if (!auditNumber || !transactionId) {
      setItems([]);
      setError("");
      setLoadedIdentity(identity);
      setIsRequesting(false);
      return undefined;
    }

    const controller = new AbortController();
    let active = true;
    setItems([]);
    setLoadedIdentity("");
    setIsRequesting(true);
    setError("");

    getAuditBillingItemChecks(auditNumber, transactionId, { signal: controller.signal })
      .then((result) => {
        if (active) {
          setItems(result.items || []);
          setLoadedIdentity(identity);
        }
      })
      .catch((requestError) => {
        if (active && requestError.name !== "AbortError") {
          setItems([]);
          setError(requestError.message || "Não foi possível carregar a conferência dos itens.");
          setLoadedIdentity(identity);
        }
      })
      .finally(() => {
        if (active) setIsRequesting(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [auditNumber, transactionId, identity]);

  const checkedByKey = useMemo(
    () => new Map(items.map((item) => [makeItemKey(item.itemType, item.sourceId), item.checked])),
    [items],
  );
  const checkedCount = useMemo(() => items.filter((item) => item.checked).length, [items]);
  const hasTransaction = Boolean(transactionId);
  const isLoading = !hasTransaction || isRequesting || loadedIdentity !== identity;
  const isComplete = hasTransaction && !isLoading && !error && checkedCount === items.length;

  async function toggleItem(item, checked) {
    const reference = getBillingItemCheckReference(item);
    if (!reference || isUpdating || !transactionId) return;
    const requestIdentity = identity;
    setIsUpdating(true);
    setError("");
    try {
      const result = await updateAuditBillingItemCheck(
        auditNumber,
        transactionId,
        reference,
        checked,
      );
      if (identityRef.current === requestIdentity) setItems(result.items || []);
    } catch (requestError) {
      if (identityRef.current === requestIdentity) {
        setError(requestError.message || "Não foi possível atualizar a conferência do item.");
      }
    } finally {
      if (identityRef.current === requestIdentity) setIsUpdating(false);
    }
  }

  return {
    checkedByKey,
    checkedCount,
    error,
    isComplete,
    isLoading,
    isUpdating,
    items,
    hasTransaction,
    totalCount: items.length,
    toggleItem,
  };
}
