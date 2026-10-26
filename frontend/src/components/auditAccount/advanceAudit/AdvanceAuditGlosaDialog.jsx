import { useState } from "react";

import { useInterfaceConfiguration } from "../../../contexts/interfaceConfiguration";
import DiscountDialog from "../actions/discounts/dialogs/DiscountDialog";
import DiscountReasonFields from "../actions/discounts/item/DiscountReasonFields";
import { useDiscountReasons } from "../actions/discounts/item/useDiscountReasons";

function AdvanceAuditGlosaDialog({ item, onClose, onConfirm, isSaving = false }) {
  const { defaultGlosaMotiveId = "" } = useInterfaceConfiguration();
  const { reasons, loadError } = useDiscountReasons("N");
  const [reasonId, setReasonId] = useState(String(defaultGlosaMotiveId || ""));
  const [notes, setNotes] = useState("");
  const [submitError, setSubmitError] = useState("");
  const selectedReason = reasons.find((reason) => reason.id === reasonId);
  const canConfirm = Boolean(
    selectedReason && (!selectedReason.requiresOpinion || notes.trim()) && !loadError && !isSaving,
  );

  async function handleConfirm() {
    if (!canConfirm) return;
    setSubmitError("");
    try {
      await onConfirm({ reason: selectedReason.id, notes: notes.trim() });
      onClose();
    } catch (error) {
      setSubmitError(error.message || "Não foi possível glosar o item da guia.");
    }
  }

  return (
    <DiscountDialog
      title="Glosar item da guia"
      variant="item"
      onClose={onClose}
      onConfirm={handleConfirm}
      confirmDisabled={!canConfirm}
      confirmLabel={
        isSaving ? (
          <span className="discount-dialog__spinner" role="status" aria-label="Salvando" />
        ) : (
          "Confirmar glosa"
        )
      }
    >
      <div className="advance-audit-glosa-summary">
        <strong>{item.code || "Item da guia"}</strong>
        {item.description && <span>{item.description}</span>}
        <span>
          Quantidade solicitada: {item.requestedQuantity}. A quantidade autorizada ficará zerada.
        </span>
      </div>
      <DiscountReasonFields
        reason={selectedReason?.id || ""}
        notes={notes}
        reasons={reasons}
        onReasonChange={setReasonId}
        onNotesChange={setNotes}
        loadError={loadError}
        requiresOpinion={selectedReason?.requiresOpinion}
        motiveType="N"
        notesLabel="Justificativa"
        notesPlaceholder="Informe a justificativa da glosa"
        showRequiredIndicator
        showTissReasonPicker={false}
      />
      {!loadError && reasons.length === 0 && (
        <p className="discount-dialog__error" role="status">
          Não há motivos de glosa ativos disponíveis para esta análise.
        </p>
      )}
      {submitError && (
        <p className="discount-dialog__error" role="alert">
          {submitError}
        </p>
      )}
    </DiscountDialog>
  );
}

export default AdvanceAuditGlosaDialog;
