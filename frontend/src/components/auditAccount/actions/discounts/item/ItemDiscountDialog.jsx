import { useState } from "react";
import { formatCurrency, parseCurrency } from "../../../../../utils/currency";
import DiscountDialog from "../dialogs/DiscountDialog";
import DiscountReasonFields from "./DiscountReasonFields";
import { useDiscountReasons } from "./useDiscountReasons";
import { useTissGlosaReasons } from "./useTissGlosaReasons";
import { useAuditValuesVisibility } from "../../../../../contexts/interfaceConfiguration";

function ItemDiscountDialog({ item, onClose, onConfirm }) {
  const showAuditValues = useAuditValuesVisibility();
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
  const requiresOpinion = selectedReason?.requiresOpinion || false;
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
  const [discountedQuantity, setDiscountedQuantity] = useState(
    item.discountedItemQuantity > 0 ? String(item.discountedItemQuantity) : "",
  );
  const [isTotalItemDiscount, setIsTotalItemDiscount] = useState(
    item.discountedItemQuantity > 0 &&
      item.discountedItemQuantity >= (Number(item.billedQuantity) || 0),
  );
  const [error, setError] = useState("");

  const totalQuantity = Number(item.billedQuantity) || 0;
  const unitValue = parseCurrency(item.unitValue);
  const totalValue = parseCurrency(item.currentValue);
  const currentDiscountedQuantity = Number(discountedQuantity) || 0;
  const discountValue = isTotalItemDiscount ? totalValue : currentDiscountedQuantity * unitValue;
  const authorizedQuantity = totalQuantity - currentDiscountedQuantity;
  const finalValue = totalValue - discountValue;
  const canConfirm = Boolean(
    selectedReason && selectedTissReason && notes.trim() && currentDiscountedQuantity > 0,
  );

  function handleQuantityChange(event) {
    const value = event.target.value;
    const quantity = Number(value);

    if (value && quantity > totalQuantity) {
      setDiscountedQuantity("");
      setError("A quantidade glosada não pode ser maior que a quantidade total do item.");
      return;
    }

    setError("");
    setDiscountedQuantity(value);
  }

  function handleTotalItemDiscountChange(event) {
    const checked = event.target.checked;
    setIsTotalItemDiscount(checked);
    setError("");
    setDiscountedQuantity(checked ? String(totalQuantity) : "");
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
        notesRequired
        showRequiredIndicator={false}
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
        <ReadOnlyField label="Quantidade total item" value={String(totalQuantity)} />
        {showAuditValues && (
          <ReadOnlyField label="Valor total item" value={formatCurrency(totalValue)} />
        )}
      </div>

      <div
        className={`item-discount-entry-values${showAuditValues ? "" : " item-discount-entry-values--quantities-only"}`}
      >
        <label>
          <span>Quantidade item glosa</span>
          <input
            type="number"
            min="1"
            max={totalQuantity}
            value={discountedQuantity}
            onChange={handleQuantityChange}
            readOnly={isTotalItemDiscount}
          />
        </label>

        {showAuditValues && (
          <ReadOnlyField label="Valor glosa total" value={formatCurrency(discountValue)} />
        )}

        <label className="item-discount-checkbox">
          <input
            type="checkbox"
            checked={isTotalItemDiscount}
            onChange={handleTotalItemDiscountChange}
          />
          Glosa total item
        </label>
      </div>

      <div
        className={`item-discount-values${showAuditValues ? "" : " item-discount-values--quantities-only"}`}
      >
        <ReadOnlyField
          label="Quantidade autorizada"
          value={String(Math.max(0, authorizedQuantity))}
        />
        {showAuditValues && (
          <ReadOnlyField label="Valor final" value={formatCurrency(Math.max(0, finalValue))} />
        )}
      </div>

      {error && <p className="discount-dialog__error">{error}</p>}
    </DiscountDialog>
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
