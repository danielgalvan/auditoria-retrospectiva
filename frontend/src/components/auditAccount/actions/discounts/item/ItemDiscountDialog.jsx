import { useState } from "react";
import { formatCurrency, parseCurrency } from "../../../../../utils/currency";
import DiscountDialog from "../dialogs/DiscountDialog";
import DiscountReasonFields from "./DiscountReasonFields";
import { useDiscountReasons } from "./useDiscountReasons";
import { useTissGlosaReasons } from "./useTissGlosaReasons";
import {
  useAuditValuesVisibility,
  useInterfaceConfiguration,
} from "../../../../../contexts/interfaceConfiguration";

function ItemDiscountDialog({ item, onClose, onConfirm }) {
  const showAuditValues = useAuditValuesVisibility();
  const { discountQuantityInput = "discounted" } = useInterfaceConfiguration();
  const isReleasedQuantityInput = discountQuantityInput === "released";
  const totalQuantity = Number(item.billedQuantity) || 0;
  const initialDiscountedQuantity = Number(item.discountedItemQuantity) || 0;
  const [reason, setReason] = useState(item.discountReason || "");
  const [tissReasonSequence, setTissReasonSequence] = useState(
    item.tissReasonSequence ? String(item.tissReasonSequence) : "",
  );
  const [notes, setNotes] = useState(item.discountNotes || "");
  const { reasons, loadError } = useDiscountReasons("N");
  const {
    reasons: tissReasons,
    loading: tissReasonsLoading,
    loadError: tissReasonsLoadError,
  } = useTissGlosaReasons();
  const selectedReason =
    reasons.find((option) => option.id === reason) ||
    reasons.find((option) => option.description === reason);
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
  const requiresOpinion = Boolean(
    selectedReason?.requiresOpinion || selectedTissReason?.requiresOpinion,
  );
  const [quantityInputs, setQuantityInputs] = useState({
    discounted: initialDiscountedQuantity > 0 ? String(initialDiscountedQuantity) : "",
    released: String(Math.max(0, totalQuantity - initialDiscountedQuantity)),
  });
  const [error, setError] = useState("");

  const unitValue = parseCurrency(item.unitValue);
  const totalValue = parseCurrency(item.currentValue);
  const enteredQuantity = isReleasedQuantityInput
    ? quantityInputs.released
    : quantityInputs.discounted;
  const enteredNumber = Number(enteredQuantity) || 0;
  const currentDiscountedQuantity =
    enteredQuantity === ""
      ? 0
      : Math.min(
          totalQuantity,
          Math.max(0, isReleasedQuantityInput ? totalQuantity - enteredNumber : enteredNumber),
        );
  const isTotalItemDiscount = totalQuantity > 0 && currentDiscountedQuantity >= totalQuantity;
  const discountValue = isTotalItemDiscount ? totalValue : currentDiscountedQuantity * unitValue;
  const authorizedQuantity = totalQuantity - currentDiscountedQuantity;
  const finalValue = totalValue - discountValue;
  const canConfirm = Boolean(
    selectedReason &&
    selectedTissReason &&
    (!requiresOpinion || notes.trim()) &&
    enteredQuantity !== "" &&
    currentDiscountedQuantity > 0,
  );

  function handleQuantityChange(event) {
    const value = event.target.value;
    const quantity = Number(value);
    const minimum = isReleasedQuantityInput ? 0 : 1;

    if (value && (quantity > totalQuantity || quantity < minimum)) {
      setQuantityInputs((current) => ({
        ...current,
        [isReleasedQuantityInput ? "released" : "discounted"]: "",
        [isReleasedQuantityInput ? "discounted" : "released"]: isReleasedQuantityInput
          ? ""
          : String(totalQuantity),
      }));
      setError(
        isReleasedQuantityInput
          ? "A quantidade liberada deve estar entre zero e a quantidade apresentada."
          : "A quantidade glosada deve ser maior que zero e não pode ultrapassar a quantidade apresentada.",
      );
      return;
    }

    setError("");
    setQuantityInputs((current) => ({
      ...current,
      [isReleasedQuantityInput ? "released" : "discounted"]: value,
      [isReleasedQuantityInput ? "discounted" : "released"]: value
        ? String(Math.max(0, totalQuantity - quantity))
        : isReleasedQuantityInput
          ? ""
          : String(totalQuantity),
    }));
  }

  function handleTotalItemDiscountChange(event) {
    const checked = event.target.checked;
    setError("");
    setQuantityInputs(
      checked
        ? { discounted: String(totalQuantity), released: "0" }
        : { discounted: "", released: String(totalQuantity) },
    );
  }

  return (
    <DiscountDialog
      title="Glosa Item"
      variant="item"
      onClose={onClose}
      onConfirm={() =>
        onConfirm({
          reason: selectedReason.id,
          reasonDescription: selectedReason.description,
          tissReasonSequence: selectedTissReason?.sequence ?? null,
          tissReasonCode: selectedTissReason?.code ?? "",
          tissReasonDescription: selectedTissReason?.description ?? "",
          notes: notes.trim(),
          discountedQuantity: currentDiscountedQuantity,
        })
      }
      confirmDisabled={!canConfirm}
      confirmLabel="Confirmar Glosa Item"
    >
      <DiscountReasonFields
        reason={selectedReason?.id || ""}
        notes={notes}
        reasons={reasons}
        onReasonChange={setReason}
        onNotesChange={setNotes}
        loadError={loadError}
        requiresOpinion={requiresOpinion}
        notesLabel="Justificativa"
        notesPlaceholder="Informe a justificativa da glosa do item"
        showTissReasonPicker
        tissReasons={tissReasons}
        tissReasonSequence={tissReasonSequence}
        onTissReasonChange={setTissReasonSequence}
        tissReasonsLoading={tissReasonsLoading}
        tissReasonsLoadError={tissReasonsLoadError}
        tissReasonFallback={selectedTissReason}
      />

      <div
        className={`item-discount-values${showAuditValues ? "" : " item-discount-values--quantities-only"}`}
      >
        <ReadOnlyField label="Quantidade apresentada" value={String(totalQuantity)} />
        {showAuditValues && (
          <ReadOnlyField label="Valor total item" value={formatCurrency(totalValue)} />
        )}
      </div>

      <div
        className={`item-discount-entry-values${showAuditValues ? "" : " item-discount-entry-values--quantities-only"}`}
      >
        {isReleasedQuantityInput ? (
          <ReadOnlyField label="Quantidade glosada" value={String(currentDiscountedQuantity)} />
        ) : (
          <QuantityInputField
            label="Quantidade glosada"
            min="1"
            max={totalQuantity}
            value={quantityInputs.discounted}
            onChange={handleQuantityChange}
            readOnly={isTotalItemDiscount}
          />
        )}

        {showAuditValues && (
          <ReadOnlyField label="Valor glosa total" value={formatCurrency(discountValue)} />
        )}

        <label className="item-discount-checkbox">
          <input
            type="checkbox"
            checked={isTotalItemDiscount}
            onChange={handleTotalItemDiscountChange}
          />
          Glosar o item por completo
        </label>
      </div>

      <div
        className={`item-discount-values${showAuditValues ? "" : " item-discount-values--quantities-only"}`}
      >
        {isReleasedQuantityInput ? (
          <QuantityInputField
            label="Quantidade liberada"
            min="0"
            max={totalQuantity}
            value={quantityInputs.released}
            onChange={handleQuantityChange}
            readOnly={isTotalItemDiscount}
          />
        ) : (
          <ReadOnlyField
            label="Quantidade liberada"
            value={String(Math.max(0, authorizedQuantity))}
          />
        )}
        {showAuditValues && (
          <ReadOnlyField label="Valor final" value={formatCurrency(Math.max(0, finalValue))} />
        )}
      </div>

      {error && <p className="discount-dialog__error">{error}</p>}
    </DiscountDialog>
  );
}

function QuantityInputField({ label, min, max, value, onChange, readOnly }) {
  return (
    <label>
      <span>{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={onChange}
        readOnly={readOnly}
      />
    </label>
  );
}

function ReadOnlyField({ label, value }) {
  return (
    <label>
      <span>{label}</span>
      <input value={value} readOnly />
    </label>
  );
}

export default ItemDiscountDialog;
