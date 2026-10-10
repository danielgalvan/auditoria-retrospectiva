import { useState } from "react";

import DiscountReasonFields from "../item/DiscountReasonFields";
import DiscountDialog from "./DiscountDialog";
import { useDiscountReasons } from "../item/useDiscountReasons";

function TotalDiscountDialog({ onClose, onConfirm }) {
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const { reasons, loadError } = useDiscountReasons("N");
  const selectedReason = reasons.find((item) => item.id === reason);
  const requiresOpinion = selectedReason?.requiresOpinion || false;

  const canConfirm = Boolean(selectedReason && (!requiresOpinion || notes.trim()));

  return (
    <DiscountDialog
      title="Glosa Total"
      onClose={onClose}
      onConfirm={() =>
        onConfirm({
          reason,
          reasonDescription: selectedReason.description,
          notes: notes.trim(),
        })
      }
      confirmDisabled={!canConfirm}
      confirmLabel="Confirmar Glosa Total"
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
      />
    </DiscountDialog>
  );
}

export default TotalDiscountDialog;
