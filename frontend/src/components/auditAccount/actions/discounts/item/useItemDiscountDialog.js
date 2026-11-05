import { useEffect, useMemo, useState } from "react";
import { parseCurrency } from "../../../../../utils/currency";
import { getAuditOccurrences } from "../../../../../services/audit/observations/auditOccurrencesService";
import { addTissGlosaToBillingItem } from "../../../../../services/audit/items/billingItemsService";
import { getCurrentItemGlosas } from "./itemDiscountDialogUtils";
import { useDiscountReasons } from "./useDiscountReasons";
import { useTissGlosaReasons } from "./useTissGlosaReasons";
import {
  useAuditValuesVisibility,
  useInterfaceConfiguration,
} from "../../../../../contexts/interfaceConfiguration";

function useItemDiscountDialog({ auditNumber, transactionId, item }) {
  const isHonorariaParticipant = Boolean(item.isHonorariaParticipant);
  const showAuditValues = useAuditValuesVisibility() && !isHonorariaParticipant;
  const {
    discountQuantityInput = "released",
    defaultReleaseMotiveId = "",
    defaultGlosaMotiveId = "",
  } = useInterfaceConfiguration();
  const isReleasedQuantityInput = discountQuantityInput === "released";
  const totalQuantity = isHonorariaParticipant ? 1 : Number(item.billedQuantity) || 0;
  const initialDiscountedQuantity = Number(item.discountedItemQuantity) || 0;
  const [reasonSelection, setReasonSelection] = useState({
    motiveType: null,
    id: item.discountReason || "",
  });
  const [tissReasonSequence, setTissReasonSequence] = useState("");
  const [notes, setNotes] = useState(item.discountNotes || "");
  const [currentGlosas, setCurrentGlosas] = useState([]);
  const [advanceAuditContext, setAdvanceAuditContext] = useState(null);
  const [currentGlosasLoading, setCurrentGlosasLoading] = useState(true);
  const [currentGlosasError, setCurrentGlosasError] = useState("");
  const [isAddingTissReason, setIsAddingTissReason] = useState(false);
  const [tissAddError, setTissAddError] = useState("");
  const [quantityInputs, setQuantityInputs] = useState(() => {
    if (isReleasedQuantityInput) {
      const initialReleasedQuantity = item.revertDiscount
        ? totalQuantity
        : Math.max(0, totalQuantity - initialDiscountedQuantity);
      return { released: String(initialReleasedQuantity) };
    }
    const initialGlosedQuantity = item.revertDiscount
      ? 0
      : initialDiscountedQuantity > 0
        ? initialDiscountedQuantity
        : totalQuantity;
    return { discounted: String(initialGlosedQuantity) };
  });
  const enteredQuantity = isHonorariaParticipant
    ? "1"
    : isReleasedQuantityInput
      ? quantityInputs.released
      : quantityInputs.discounted;
  const enteredNumber = Number(enteredQuantity) || 0;
  const isCounterDecision =
    !isHonorariaParticipant && enteredQuantity !== "" && enteredNumber === 0;
  const motiveType = isHonorariaParticipant
    ? isReleasedQuantityInput
      ? "S"
      : "N"
    : isReleasedQuantityInput
      ? isCounterDecision
        ? "N"
        : "S"
      : isCounterDecision
        ? "S"
        : "N";
  const defaultMotiveId = isCounterDecision
    ? isReleasedQuantityInput
      ? defaultGlosaMotiveId
      : defaultReleaseMotiveId
    : item.revertDiscount && motiveType === "S"
      ? defaultReleaseMotiveId
      : "";
  const { reasons, loadError } = useDiscountReasons(motiveType);
  const {
    reasons: tissReasons,
    loading: tissReasonsLoading,
    loadError: tissReasonsLoadError,
  } = useTissGlosaReasons();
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

    loadCurrentGlosas();
    return () => {
      active = false;
    };
  }, [auditNumber, isHonorariaParticipant, isReleasedQuantityInput, item, totalQuantity]);
  const savedReasonIsAvailable = reasons.some(
    (option) => option.id === reasonSelection.id || option.description === reasonSelection.id,
  );
  const selectedReason =
    reasonSelection.motiveType === motiveType ||
    (reasonSelection.motiveType === null && savedReasonIsAvailable)
      ? reasons.find(
          (option) => option.id === reasonSelection.id || option.description === reasonSelection.id,
        )
      : reasons.find((option) => option.id === defaultMotiveId);
  const selectedTissReason =
    tissReasons.find((option) => String(option.sequence) === tissReasonSequence) ||
    (item.tissReasonSequence &&
    String(item.tissReasonSequence) === tissReasonSequence &&
    item.tissReasonDescription
      ? {
          sequence: item.tissReasonSequence,
          code: item.tissReasonCode,
          description: item.tissReasonDescription,
        }
      : null);
  const requiresOpinion = false;
  const activeTissCodes = useMemo(
    () =>
      currentGlosas
        .filter((occurrence) => occurrence.active && occurrence.code)
        .map((occurrence) => String(occurrence.code).trim()),
    [currentGlosas],
  );
  const [error, setError] = useState("");

  const unitValue = parseCurrency(item.unitValue);
  const totalValue = parseCurrency(item.currentValue);
  const currentDiscountedQuantity = isHonorariaParticipant
    ? isReleasedQuantityInput
      ? 0
      : 1
    : enteredQuantity === ""
      ? 0
      : isReleasedQuantityInput
        ? Math.max(0, totalQuantity - enteredNumber)
        : Math.min(totalQuantity, enteredNumber);
  const currentReleasedQuantity = isHonorariaParticipant
    ? isReleasedQuantityInput
      ? 1
      : 0
    : Math.max(0, totalQuantity - currentDiscountedQuantity);
  const isTotalItemDiscount =
    totalQuantity > 0 &&
    enteredQuantity !== "" &&
    (isReleasedQuantityInput ? enteredNumber === 0 : enteredNumber >= totalQuantity);
  const isValidItemDiscount = isHonorariaParticipant
    ? true
    : totalQuantity > 0 &&
      enteredQuantity !== "" &&
      enteredNumber >= 0 &&
      enteredNumber <= totalQuantity;
  const discountValue = isTotalItemDiscount ? totalValue : currentDiscountedQuantity * unitValue;
  const finalValue = totalValue - discountValue;
  const canConfirm = Boolean(
    !currentGlosasLoading &&
    !currentGlosasError &&
    !isAddingTissReason &&
    selectedReason &&
    enteredQuantity !== "" &&
    isValidItemDiscount,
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

  function handleTotalItemDiscountChange(event) {
    const checked = event.target.checked;
    setError("");
    if (checked) {
      setQuantityInputs(
        isReleasedQuantityInput ? { released: "0" } : { discounted: String(totalQuantity) },
      );
    } else {
      setQuantityInputs(
        isReleasedQuantityInput ? { released: String(totalQuantity) } : { discounted: "" },
      );
    }
  }

  function handleQuantityChange(event) {
    const value = event.target.value;
    const quantity = Number(value);

    if (value && (quantity > totalQuantity || quantity < 0)) {
      setQuantityInputs({ [isReleasedQuantityInput ? "released" : "discounted"]: "" });
      setError(
        `A quantidade ${isReleasedQuantityInput ? "liberada" : "glosada"} deve estar entre zero e a quantidade apresentada.`,
      );
      return;
    }

    setError("");
    setQuantityInputs({ [isReleasedQuantityInput ? "released" : "discounted"]: value });
  }

  function handleReasonChange(nextReason) {
    setReasonSelection({ motiveType, id: nextReason });
  }

  return {
    isHonorariaParticipant,
    showAuditValues,
    isReleasedQuantityInput,
    totalQuantity,
    selectedReason,
    notes,
    setNotes,
    reasons,
    loadError,
    requiresOpinion,
    motiveType,
    tissReasons,
    tissReasonSequence,
    setTissReasonSequence,
    tissReasonsLoading,
    tissReasonsLoadError,
    selectedTissReason,
    activeTissCodes,
    currentGlosas,
    advanceAuditContext,
    currentGlosasLoading,
    currentGlosasError,
    removeAdvanceAuditGlosa,
    isAddingTissReason,
    tissAddError,
    quantityInputs,
    isTotalItemDiscount,
    currentDiscountedQuantity,
    currentReleasedQuantity,
    totalValue,
    discountValue,
    finalValue,
    canConfirm,
    error,
    handleAddTissReason,
    handleTotalItemDiscountChange,
    handleQuantityChange,
    handleReasonChange,
  };
}

function mergeAdvanceAuditGlosas(currentGlosas, advanceGlosas) {
  const imported = advanceGlosas.map((glosa) => ({
    ...glosa,
    id: `advance-${glosa.sequence}`,
    type: "glosa",
    active: true,
    origin: "Auditoria antecipada",
    isAdvanceAudit: true,
  }));
  return [...currentGlosas, ...imported];
}

export default useItemDiscountDialog;
