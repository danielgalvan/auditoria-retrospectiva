import { useState } from "react";

import {
  useAuditValuesVisibility,
  useInterfaceConfiguration,
} from "../../../../../contexts/interfaceConfiguration";
import { useDiscountReasons } from "./useDiscountReasons";
import { useTissGlosaReasons } from "./useTissGlosaReasons";
import useItemAuditGlosas from "./useItemAuditGlosas";
import useItemDiscountQuantities from "./useItemDiscountQuantities";
import useItemDiscountReasonSelection from "./useItemDiscountReasonSelection";
import useItemTissGlosaActions from "./useItemTissGlosaActions";

function useItemDiscountDialog({ auditNumber, transactionId, item }) {
  const isHonorariaParticipant = Boolean(item.isHonorariaParticipant);
  const showAuditValues = useAuditValuesVisibility() && !isHonorariaParticipant;
  const {
    discountQuantityInput = "released",
    defaultReleaseMotiveId = "",
    defaultGlosaMotiveId = "",
  } = useInterfaceConfiguration();
  const isReleasedQuantityInput = discountQuantityInput === "released";
  const [notes, setNotes] = useState(item.discountNotes || "");
  const [tissReasonSequence, setTissReasonSequence] = useState("");
  const quantities = useItemDiscountQuantities({
    item,
    isHonorariaParticipant,
    isReleasedQuantityInput,
    defaultReleaseMotiveId,
    defaultGlosaMotiveId,
  });
  const { reasons, loadError } = useDiscountReasons(quantities.motiveType);
  const {
    reasons: tissReasons,
    loading: tissReasonsLoading,
    loadError: tissReasonsLoadError,
  } = useTissGlosaReasons();
  const { selectedReason, handleReasonChange } = useItemDiscountReasonSelection({
    item,
    motiveType: quantities.motiveType,
    defaultMotiveId: quantities.defaultMotiveId,
    reasons,
  });
  const currentGlosas = useItemAuditGlosas({
    auditNumber,
    item,
    isHonorariaParticipant,
    isReleasedQuantityInput,
    totalQuantity: quantities.totalQuantity,
    setNotes,
    setQuantityInputs: quantities.setQuantityInputs,
  });
  const tissActions = useItemTissGlosaActions({
    auditNumber,
    transactionId,
    item,
    setTissReasonSequence,
    advanceAuditContext: currentGlosas.advanceAuditContext,
    setAdvanceAuditContext: currentGlosas.setAdvanceAuditContext,
    currentGlosas: currentGlosas.currentGlosas,
    setCurrentGlosas: currentGlosas.setCurrentGlosas,
    currentGlosasLoading: currentGlosas.currentGlosasLoading,
  });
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
  const requiresOpinion = Boolean(selectedReason?.requiresOpinion);
  const canConfirm = Boolean(
    !currentGlosas.currentGlosasLoading &&
    !currentGlosas.currentGlosasError &&
    !tissActions.isAddingTissReason &&
    selectedReason &&
    (!requiresOpinion || notes.trim()) &&
    quantities.enteredQuantity !== "" &&
    quantities.isValidItemDiscount,
  );

  return {
    isHonorariaParticipant,
    showAuditValues,
    isReleasedQuantityInput,
    totalQuantity: quantities.totalQuantity,
    selectedReason,
    notes,
    setNotes,
    reasons,
    loadError,
    requiresOpinion,
    motiveType: quantities.motiveType,
    tissReasons,
    tissReasonSequence,
    setTissReasonSequence,
    tissReasonsLoading,
    tissReasonsLoadError,
    selectedTissReason,
    activeTissCodes: tissActions.activeTissCodes,
    currentGlosas: currentGlosas.currentGlosas,
    advanceAuditContext: currentGlosas.advanceAuditContext,
    currentGlosasLoading: currentGlosas.currentGlosasLoading,
    currentGlosasError: currentGlosas.currentGlosasError,
    removeAdvanceAuditGlosa: tissActions.removeAdvanceAuditGlosa,
    isAddingTissReason: tissActions.isAddingTissReason,
    tissAddError: tissActions.tissAddError,
    quantityInputs: quantities.quantityInputs,
    isTotalItemDiscount: quantities.isTotalItemDiscount,
    currentDiscountedQuantity: quantities.currentDiscountedQuantity,
    currentReleasedQuantity: quantities.currentReleasedQuantity,
    totalValue: quantities.totalValue,
    discountValue: quantities.discountValue,
    finalValue: quantities.finalValue,
    canConfirm,
    error: quantities.error,
    handleAddTissReason: tissActions.handleAddTissReason,
    handleTotalItemDiscountChange: quantities.handleTotalItemDiscountChange,
    handleQuantityChange: quantities.handleQuantityChange,
    handleReasonChange,
  };
}

export default useItemDiscountDialog;
