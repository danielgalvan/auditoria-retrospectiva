import { useEffect, useState } from "react";

import { getAuditOccurrences } from "../../../../../services/audit/observations/auditOccurrencesService";
import { getCurrentItemGlosas, mergeAdvanceAuditGlosas } from "./itemDiscountDialogUtils";

function useItemAuditGlosas({
  auditNumber,
  item,
  isHonorariaParticipant,
  isReleasedQuantityInput,
  totalQuantity,
  setNotes,
  setQuantityInputs,
}) {
  const [currentGlosas, setCurrentGlosas] = useState([]);
  const [advanceAuditContext, setAdvanceAuditContext] = useState(null);
  const [currentGlosasLoading, setCurrentGlosasLoading] = useState(true);
  const [currentGlosasError, setCurrentGlosasError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadCurrentGlosas() {
      if (!auditNumber || !item.accountNumber) {
        if (active) {
          setCurrentGlosas([]);
          setCurrentGlosasLoading(false);
        }
        return;
      }

      setCurrentGlosasLoading(true);
      setCurrentGlosasError("");
      try {
        const response = await getAuditOccurrences(auditNumber, item.accountNumber, item);
        if (active) {
          const itemGlosas = getCurrentItemGlosas(response.occurrences || [], item);
          const advanceDecision = response.advanceAudit || null;
          setAdvanceAuditContext(advanceDecision);
          setCurrentGlosas(mergeAdvanceAuditGlosas(itemGlosas, advanceDecision?.glosas || []));
          if (advanceDecision && !item.revertDiscount) {
            if (!item.discountNotes) {
              setNotes((current) => current || advanceDecision.justification || "");
            }
            if ((Number(item.discountedItemQuantity) || 0) === 0 && !isHonorariaParticipant) {
              const authorized = Math.min(
                totalQuantity,
                Number(advanceDecision.authorizedQuantity) || 0,
              );
              const denied = Math.min(totalQuantity, Number(advanceDecision.deniedQuantity) || 0);
              setQuantityInputs(
                isReleasedQuantityInput
                  ? { released: String(authorized) }
                  : { discounted: String(denied) },
              );
            }
          }
        }
      } catch (requestError) {
        if (active) {
          setCurrentGlosas([]);
          setCurrentGlosasError(
            requestError.message || "Não foi possível carregar as glosas atuais.",
          );
        }
      } finally {
        if (active) setCurrentGlosasLoading(false);
      }
    }

    void loadCurrentGlosas();
    return () => {
      active = false;
    };
  }, [
    auditNumber,
    isHonorariaParticipant,
    isReleasedQuantityInput,
    item,
    setNotes,
    setQuantityInputs,
    totalQuantity,
  ]);

  return {
    currentGlosas,
    setCurrentGlosas,
    advanceAuditContext,
    setAdvanceAuditContext,
    currentGlosasLoading,
    currentGlosasError,
  };
}

export default useItemAuditGlosas;
