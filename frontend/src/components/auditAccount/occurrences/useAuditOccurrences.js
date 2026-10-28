import { useEffect, useMemo, useState } from "react";

import {
  getAuditOccurrences,
  glossAuditOccurrence,
  releaseAuditOccurrence,
} from "../../../services/audit/observations/auditOccurrencesService";
import { getOccurrenceType } from "./auditOccurrencesPresentation";

const EMPTY_ITEM_CONTEXT = Object.freeze({});

function hasItemContext(itemContext) {
  return Boolean(itemContext?.materialAccountId || itemContext?.procedureAccountId);
}

function useAuditOccurrences({
  auditNumber,
  accountNumber,
  transactionId,
  itemContext,
  accountOnly,
}) {
  const contextAccountNumber = itemContext?.accountNumber;
  const contextProcedureAccountId = itemContext?.procedureAccountId;
  const contextMaterialAccountId = itemContext?.materialAccountId;
  const contextParticipantId = itemContext?.procedureParticipantId;
  const occurrenceAccountNumber = accountOnly ? accountNumber : contextAccountNumber;
  const hasContext =
    accountOnly ||
    (Boolean(contextAccountNumber) &&
      hasItemContext({
        procedureAccountId: contextProcedureAccountId,
        materialAccountId: contextMaterialAccountId,
      }));
  const effectiveItemContext = useMemo(() => {
    if (accountOnly) return EMPTY_ITEM_CONTEXT;

    const context = {};
    if (contextAccountNumber !== undefined) context.accountNumber = contextAccountNumber;
    if (contextProcedureAccountId !== undefined)
      context.procedureAccountId = contextProcedureAccountId;
    if (contextMaterialAccountId !== undefined)
      context.materialAccountId = contextMaterialAccountId;
    if (contextParticipantId !== undefined) context.procedureParticipantId = contextParticipantId;
    return context;
  }, [
    accountOnly,
    contextAccountNumber,
    contextMaterialAccountId,
    contextProcedureAccountId,
    contextParticipantId,
  ]);
  const [occurrences, setOccurrences] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedOccurrenceId, setSelectedOccurrenceId] = useState("");
  const [updatingOccurrenceId, setUpdatingOccurrenceId] = useState("");
  const [occurrenceAction, setOccurrenceAction] = useState(null);
  const filteredOccurrences =
    typeFilter === "all"
      ? occurrences
      : occurrences.filter((occurrence) => getOccurrenceType(occurrence.type).value === typeFilter);
  const selectedOccurrence =
    filteredOccurrences.find(
      (occurrence) => String(occurrence.id || "") === selectedOccurrenceId,
    ) ||
    filteredOccurrences[0] ||
    null;

  useEffect(() => {
    let active = true;

    async function loadOccurrences() {
      if (!auditNumber || !occurrenceAccountNumber || !hasContext) {
        if (active) {
          setOccurrences([]);
          setSelectedOccurrenceId("");
          setError("");
          setIsLoading(false);
        }
        return;
      }

      setIsLoading(true);
      setOccurrences([]);
      setSelectedOccurrenceId("");
      setError("");

      try {
        const response = await getAuditOccurrences(
          auditNumber,
          occurrenceAccountNumber,
          effectiveItemContext,
        );
        if (active) setOccurrences(response.occurrences || []);
      } catch (loadError) {
        if (active) setError(loadError.message);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadOccurrences();
    return () => {
      active = false;
    };
  }, [auditNumber, effectiveItemContext, hasContext, occurrenceAccountNumber]);

  function handleOccurrenceAction(occurrence) {
    if (occurrence.active) {
      setOccurrenceAction({ occurrence, active: false, title: "Liberar Item", motiveType: "S" });
      return;
    }
    setOccurrenceAction({ occurrence, active: true, title: "Glosar", motiveType: "N" });
  }

  async function confirmOccurrenceAction({ reason, opinion }) {
    if (!occurrenceAction) return;
    const { occurrence, active } = occurrenceAction;
    setOccurrenceAction(null);
    setUpdatingOccurrenceId(occurrence.id);
    setError("");

    try {
      const updateOccurrence = active ? glossAuditOccurrence : releaseAuditOccurrence;
      const response = await updateOccurrence(auditNumber, occurrenceAccountNumber, occurrence.id, {
        reason,
        opinion,
        ...(active ? {} : { transactionId }),
        itemContext: effectiveItemContext,
      });
      setOccurrences(response.occurrences || []);
    } catch (actionError) {
      setError(
        actionError.message ||
          (active
            ? "Não foi possível aplicar a glosa da ocorrência."
            : "Não foi possível liberar o item."),
      );
    } finally {
      setUpdatingOccurrenceId("");
    }
  }

  return {
    occurrenceAccountNumber,
    effectiveItemContext,
    hasContext,
    occurrences,
    isLoading,
    error,
    setError,
    typeFilter,
    setTypeFilter,
    filteredOccurrences,
    selectedOccurrence,
    selectedOccurrenceId,
    setSelectedOccurrenceId,
    updatingOccurrenceId,
    occurrenceAction,
    setOccurrenceAction,
    handleOccurrenceAction,
    confirmOccurrenceAction,
  };
}

export default useAuditOccurrences;
