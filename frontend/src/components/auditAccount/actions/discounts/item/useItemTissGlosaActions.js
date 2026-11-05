import { useMemo, useState } from "react";

import { addTissGlosaToBillingItem } from "../../../../../services/audit/items/billingItemsService";
import { getCurrentItemGlosas, mergeAdvanceAuditGlosas } from "./itemDiscountDialogUtils";

function useItemTissGlosaActions({
  auditNumber,
  transactionId,
  item,
  setTissReasonSequence,
  advanceAuditContext,
  setAdvanceAuditContext,
  currentGlosas,
  setCurrentGlosas,
  currentGlosasLoading,
}) {
  const [isAddingTissReason, setIsAddingTissReason] = useState(false);
  const [tissAddError, setTissAddError] = useState("");
  const activeTissCodes = useMemo(
    () =>
      currentGlosas
        .filter((occurrence) => occurrence.active && occurrence.code)
        .map((occurrence) => String(occurrence.code).trim()),
    [currentGlosas],
  );

  async function handleAddTissReason(tissReason) {
    if (!tissReason || isAddingTissReason || currentGlosasLoading) return;

    setIsAddingTissReason(true);
    setTissAddError("");
    try {
      if (advanceAuditContext) {
        const newGlosa = {
          sequence: String(tissReason.sequence),
          code: tissReason.code,
          description: tissReason.description,
        };
        setAdvanceAuditContext((current) => ({
          ...current,
          glosas: [
            ...(current?.glosas || []).filter(
              (glosa) => String(glosa.sequence) !== String(newGlosa.sequence),
            ),
            newGlosa,
          ],
        }));
        setCurrentGlosas((current) =>
          current.some(
            (glosa) => String(glosa.code || "").trim() === String(newGlosa.code || "").trim(),
          )
            ? current
            : [
                ...current,
                {
                  ...newGlosa,
                  id: `advance-${newGlosa.sequence}`,
                  type: "glosa",
                  active: true,
                  origin: "Auditoria antecipada",
                  isAdvanceAudit: true,
                },
              ],
        );
        setTissReasonSequence("");
        return;
      }

      const response = await addTissGlosaToBillingItem(
        auditNumber,
        transactionId,
        item,
        tissReason.sequence,
      );
      setCurrentGlosas(
        mergeAdvanceAuditGlosas(
          getCurrentItemGlosas(response.occurrences || [], item),
          advanceAuditContext?.glosas || [],
        ),
      );
      setTissReasonSequence("");
    } catch (requestError) {
      setTissAddError(requestError.message || "Não foi possível adicionar a glosa TISS.");
    } finally {
      setIsAddingTissReason(false);
    }
  }

  function removeAdvanceAuditGlosa(glosa) {
    setAdvanceAuditContext((current) =>
      current
        ? {
            ...current,
            glosas: current.glosas.filter(
              (entry) => String(entry.sequence) !== String(glosa.sequence),
            ),
          }
        : current,
    );
    setCurrentGlosas((current) => current.filter((entry) => entry.id !== glosa.id));
  }

  return {
    activeTissCodes,
    isAddingTissReason,
    tissAddError,
    handleAddTissReason,
    removeAdvanceAuditGlosa,
  };
}

export default useItemTissGlosaActions;
