import { useState } from "react";

import DiscountDialog from "../dialogs/DiscountDialog";
import DiscountReasonFields from "../item/DiscountReasonFields";
import { useDiscountReasons } from "../item/useDiscountReasons";
import { useTissGlosaReasons } from "../item/useTissGlosaReasons";

function BulkItemDiscountDialog({
  itemCount,
  decisionType = "N",
  onClose,
  onConfirm,
  isSaving = false,
  submitError = "",
}) {
  const isGlosa = decisionType === "N";
  const [reason, setReason] = useState("");
  const [tissReasonSequence, setTissReasonSequence] = useState("");
  const [notes, setNotes] = useState("");
  const { reasons, loadError } = useDiscountReasons(decisionType);
  const {
    reasons: tissReasons,
    loading: tissReasonsLoading,
    loadError: tissReasonsLoadError,
  } = useTissGlosaReasons();
  const selectedReason = reasons.find((item) => item.id === reason);
  const selectedTissReason = tissReasons.find(
    (item) => String(item.sequence) === tissReasonSequence,
  );
  const requiresOpinion = Boolean(
    selectedReason?.requiresOpinion || (isGlosa && selectedTissReason?.requiresOpinion),
  );
  const canConfirm = Boolean(
    selectedReason && (!isGlosa || selectedTissReason) && (!requiresOpinion || notes.trim()),
  );

  return (
    <DiscountDialog
      title={`${isGlosa ? "Glosa" : "Liberação"} dos itens selecionados`}
      onClose={onClose}
      onConfirm={() =>
        onConfirm({
          reason,
          reasonDescription: selectedReason.description,
          motiveType: decisionType,
          tissReasonSequence: isGlosa ? (selectedTissReason?.sequence ?? null) : null,
          tissReasonCode: isGlosa ? (selectedTissReason?.code ?? "") : "",
          tissReasonDescription: isGlosa ? (selectedTissReason?.description ?? "") : "",
          notes: notes.trim(),
        })
      }
      confirmDisabled={!canConfirm || isSaving}
      confirmLabel={
        isSaving
          ? isGlosa
            ? "Aplicando glosas..."
            : "Liberando itens..."
          : `Confirmar ${isGlosa ? "Glosa" : "Liberação"} dos Itens`
      }
    >
      <p className="bulk-item-discount-summary">
        {isGlosa ? "Será aplicada glosa total" : "Será liberada a quantidade pendente"} a{" "}
        {itemCount} {itemCount === 1 ? "item selecionado" : "itens selecionados"}.
      </p>
      <DiscountReasonFields
        reason={reason}
        notes={notes}
        reasons={reasons}
        onReasonChange={setReason}
        onNotesChange={setNotes}
        loadError={loadError}
        requiresOpinion={requiresOpinion}
        motiveType={decisionType}
        notesLabel="Justificativa"
        notesPlaceholder={`Informe a justificativa da ${isGlosa ? "glosa" : "liberação"} dos itens`}
        showTissReasonPicker={isGlosa}
        tissReasons={tissReasons}
        tissReasonSequence={tissReasonSequence}
        onTissReasonChange={setTissReasonSequence}
        tissReasonsLoading={tissReasonsLoading}
        tissReasonsLoadError={tissReasonsLoadError}
      />
      {submitError && (
        <p className="bulk-item-action-error" role="alert">
          {submitError}
        </p>
      )}
    </DiscountDialog>
  );
}

export default BulkItemDiscountDialog;
