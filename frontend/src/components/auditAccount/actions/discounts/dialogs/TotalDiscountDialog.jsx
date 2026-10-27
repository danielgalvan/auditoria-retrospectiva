import { useState } from "react";

import DiscountReasonFields from "../item/DiscountReasonFields";
import DiscountDialog from "./DiscountDialog";
import { useDiscountReasons } from "../item/useDiscountReasons";
import { useTissGlosaReasons } from "../item/useTissGlosaReasons";

function TotalDiscountDialog({ onClose, onConfirm, isSaving = false, submitError = "" }) {
  const [reason, setReason] = useState("");
  const [tissReasonSequence, setTissReasonSequence] = useState("");
  const [notes, setNotes] = useState("");
  const { reasons, loadError } = useDiscountReasons("N");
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
    selectedReason?.requiresOpinion || selectedTissReason?.requiresOpinion,
  );

  const canConfirm = Boolean(
    selectedReason && selectedTissReason && (!requiresOpinion || notes.trim()),
  );

  return (
    <DiscountDialog
      title="Glosa Total"
      onClose={onClose}
      onConfirm={() =>
        onConfirm({
          reason,
          reasonDescription: selectedReason.description,
          tissReasonSequence: selectedTissReason?.sequence ?? null,
          tissReasonCode: selectedTissReason?.code ?? "",
          tissReasonDescription: selectedTissReason?.description ?? "",
          notes: notes.trim(),
        })
      }
      confirmDisabled={!canConfirm || isSaving}
      confirmLabel={isSaving ? "Aplicando glosa total..." : "Confirmar Glosa Total"}
    >
      <DiscountReasonFields
        reason={reason}
        notes={notes}
        reasons={reasons}
        onReasonChange={setReason}
        onNotesChange={setNotes}
        loadError={loadError}
        requiresOpinion={requiresOpinion}
        notesLabel="Justificativa"
        notesPlaceholder="Informe a justificativa da glosa total"
        showTissReasonPicker
        tissReasons={tissReasons}
        tissReasonSequence={tissReasonSequence}
        onTissReasonChange={setTissReasonSequence}
        tissReasonsLoading={tissReasonsLoading}
        tissReasonsLoadError={tissReasonsLoadError}
      />
      {submitError && (
        <p className="total-discount-error" role="alert">
          {submitError}
        </p>
      )}
    </DiscountDialog>
  );
}

export default TotalDiscountDialog;
