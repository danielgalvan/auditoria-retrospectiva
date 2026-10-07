import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import {
  getAuditBillingItemChecks,
  updateAllAuditBillingItemChecks,
  updateAuditBillingItemCheck,
} from "../../services/billingItemsService";

const EMPTY_ITEMS = [];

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
  const [items, setItems] = useState([]);
  const [loadedIdentity, setLoadedIdentity] = useState("");
  const [updatingIdentity, setUpdatingIdentity] = useState("");
  const [error, setError] = useState("");

  useLayoutEffect(() => {
    identityRef.current = identity;
  }, [identity]);

  useEffect(() => {
    if (!auditNumber || !transactionId) {
      return undefined;
    }

    const controller = new AbortController();
    let active = true;

    getAuditBillingItemChecks(auditNumber, transactionId, { signal: controller.signal })
      .then((result) => {
        if (active && identityRef.current === identity) {
          setItems(result.items || []);
          setError("");
          setLoadedIdentity(identity);
        }
      })
      .catch((requestError) => {
        if (active && identityRef.current === identity && requestError.name !== "AbortError") {
          setItems([]);
          setError(requestError.message || "Não foi possível carregar a conferência dos itens.");
          setLoadedIdentity(identity);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [auditNumber, transactionId, identity]);

  const currentItems = loadedIdentity === identity ? items : EMPTY_ITEMS;
  const currentError = loadedIdentity === identity ? error : "";
  const hasTransaction = Boolean(transactionId);
  const isLoading = !hasTransaction || loadedIdentity !== identity;
  const isUpdating = updatingIdentity === identity;
  const checkedByKey = useMemo(
    () =>
      new Map(
        currentItems.map((item) => [makeItemKey(item.itemType, item.sourceId), item.checked]),
      ),
    [currentItems],
  );
  const checkedCount = useMemo(
    () => currentItems.filter((item) => item.checked).length,
    [currentItems],
  );
  const isComplete =
    hasTransaction && !isLoading && !currentError && checkedCount === currentItems.length;

  async function toggleItem(item, checked) {
    const reference = getBillingItemCheckReference(item);
    if (!reference || isLoading || isUpdating || !transactionId) return false;
    const requestIdentity = identity;
    setUpdatingIdentity(requestIdentity);
    setError("");
    try {
      const result = await updateAuditBillingItemCheck(
        auditNumber,
        transactionId,
        reference,
        checked,
      );
      if (identityRef.current === requestIdentity) {
        setItems(result.items || []);
        setLoadedIdentity(requestIdentity);
        return true;
      }
    } catch (requestError) {
      if (identityRef.current === requestIdentity) {
        setError(requestError.message || "Não foi possível atualizar a conferência do item.");
      }
    } finally {
      setUpdatingIdentity((currentIdentity) =>
        currentIdentity === requestIdentity ? "" : currentIdentity,
      );
    }
    return false;
  }

  async function setAll(checked) {
    if (isLoading || isUpdating || !transactionId) return false;
    const requestIdentity = identity;
    setUpdatingIdentity(requestIdentity);
    setError("");
    try {
      const result = await updateAllAuditBillingItemChecks(auditNumber, transactionId, checked);
      if (identityRef.current === requestIdentity) {
        setItems(result.items || []);
        setLoadedIdentity(requestIdentity);
        return true;
      }
    } catch (requestError) {
      if (identityRef.current === requestIdentity) {
        setError(requestError.message || "Não foi possível atualizar a conferência dos itens.");
      }
    } finally {
      setUpdatingIdentity((currentIdentity) =>
        currentIdentity === requestIdentity ? "" : currentIdentity,
      );
    }
    return false;
  }

  return {
    checkedByKey,
    checkedCount,
    error: currentError,
    isComplete,
    isLoading,
    isUpdating,
    items: currentItems,
    hasTransaction,
    totalCount: currentItems.length,
    toggleItem,
    setAll,
  };
}
