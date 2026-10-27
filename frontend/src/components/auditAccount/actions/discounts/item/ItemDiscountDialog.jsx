import { useEffect, useMemo, useState } from "react";
import { parseCurrency } from "../../../../../utils/currency";
import { getAuditOccurrences } from "../../../../../services/audit/observations/auditOccurrencesService";
import { addTissGlosaToBillingItem } from "../../../../../services/audit/items/billingItemsService";
import DiscountDialog from "../dialogs/DiscountDialog";
import CurrentGlosasList from "./CurrentGlosasList";
import DiscountReasonFields from "./DiscountReasonFields";
import ItemDiscountQuantityFields from "./ItemDiscountQuantityFields";
import { getCurrentItemGlosas } from "./itemDiscountDialogUtils";
import { useDiscountReasons } from "./useDiscountReasons";
import { useTissGlosaReasons } from "./useTissGlosaReasons";
import {
  useAuditValuesVisibility,
  useInterfaceConfiguration,
} from "../../../../../contexts/interfaceConfiguration";

function ItemDiscountDialog({
  auditNumber,
  transactionId,
  item,
  onClose,
  onConfirm,
  isSaving = false,
  submitError = "",
}) {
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
          setCurrentGlosas(getCurrentItemGlosas(response.occurrences || [], item));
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
  }, [auditNumber, item]);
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
    if (!tissReason || isAddingTissReason) return;

    setIsAddingTissReason(true);
    setTissAddError("");
    try {
      const response = await addTissGlosaToBillingItem(
        auditNumber,
        transactionId,
        item,
        tissReason.sequence,
      );
      setCurrentGlosas(getCurrentItemGlosas(response.occurrences || [], item));
      setTissReasonSequence("");
    } catch (requestError) {
      setTissAddError(requestError.message || "Não foi possível adicionar a glosa TISS.");
    } finally {
      setIsAddingTissReason(false);
    }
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

  return (
    <DiscountDialog
      title={isReleasedQuantityInput ? "Liberar Item" : "Glosar Item"}
      variant="item"
      onClose={onClose}
      onConfirm={() =>
        onConfirm({
          reason: selectedReason.id,
          reasonDescription: selectedReason.description,
          notes: notes.trim(),
          motiveType,
          discountedQuantity: currentDiscountedQuantity,
          releasedQuantity: currentReleasedQuantity,
        })
      }
      confirmDisabled={!canConfirm || isSaving}
      confirmLabel={
        isSaving ? (
          <span className="discount-dialog__spinner" role="status" aria-label="Salvando" />
        ) : (
          `Confirmar ${motiveType === "S" ? "liberação" : "glosa"}`
        )
      }
    >
      <DiscountReasonFields
        reason={selectedReason?.id || ""}
        notes={notes}
        reasons={reasons}
        onReasonChange={handleReasonChange}
        onNotesChange={setNotes}
        loadError={loadError}
        requiresOpinion={requiresOpinion}
        motiveType={motiveType}
        notesLabel="Justificativa"
        notesPlaceholder={`Informe a justificativa da ${motiveType === "S" ? "liberação" : "glosa"} do item`}
        showTissReasonPicker={!isHonorariaParticipant || motiveType === "N"}
        tissReasons={tissReasons}
        tissReasonSequence={tissReasonSequence}
        onTissReasonChange={setTissReasonSequence}
        tissReasonsLoading={tissReasonsLoading}
        tissReasonsLoadError={tissReasonsLoadError}
        tissReasonFallback={selectedTissReason}
        tissReasonRequired={false}
        disabledTissCodes={activeTissCodes}
        onAddTissReason={handleAddTissReason}
        isAddingTissReason={isAddingTissReason}
        tissPickerContent={
          <CurrentGlosasList
            glosas={currentGlosas}
            loading={currentGlosasLoading}
            error={currentGlosasError}
          />
        }
      />

      {tissAddError && (
        <p className="discount-dialog__error" role="alert">
          {tissAddError}
        </p>
      )}

      {!isHonorariaParticipant && (
        <ItemDiscountQuantityFields
          showAuditValues={showAuditValues}
          isReleasedQuantityInput={isReleasedQuantityInput}
          totalQuantity={totalQuantity}
          totalValue={totalValue}
          currentDiscountedQuantity={currentDiscountedQuantity}
          currentReleasedQuantity={currentReleasedQuantity}
          discountValue={discountValue}
          finalValue={Math.max(0, finalValue)}
          quantityInputs={quantityInputs}
          isTotalItemDiscount={isTotalItemDiscount}
          onQuantityChange={handleQuantityChange}
          onTotalItemDiscountChange={handleTotalItemDiscountChange}
        />
      )}

      {(submitError || error) && (
        <p className="discount-dialog__error" role="alert">
          {submitError || error}
        </p>
      )}
    </DiscountDialog>
  );
}

export default ItemDiscountDialog;
