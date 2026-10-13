import { useState } from "react";

import DiscountDialog from "../dialogs/DiscountDialog";
import DiscountReasonFields from "../item/DiscountReasonFields";
import { useDiscountReasons } from "../item/useDiscountReasons";

function BulkItemDiscountDialog({ itemCount, onClose, onConfirm }) {
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const { reasons, loadError } = useDiscountReasons("N");
  const selectedReason = reasons.find((item) => item.id === reason);
  const canConfirm = Boolean(selectedReason && notes.trim());

  return (
    <DiscountDialog
      title="Glosa dos itens selecionados"
      onClose={onClose}
      onConfirm={() =>
        onConfirm({
          reason,
          reasonDescription: selectedReason.description,
          notes: notes.trim(),
        })
      }
      confirmDisabled={!canConfirm}
      confirmLabel="Confirmar Glosa dos Itens"
    >
      <p className="bulk-item-discount-summary">
        Será aplicada glosa total a {itemCount}{" "}
        {itemCount === 1 ? "item selecionado" : "itens selecionados"}.
      </p>
      <DiscountReasonFields
        reason={reason}
        notes={notes}
        reasons={reasons}
        onReasonChange={setReason}
        onNotesChange={setNotes}
        loadError={loadError}
        notesRequired
        showRequiredIndicator={false}
        notesLabel="Justificativa"
        notesPlaceholder="Informe a justificativa da glosa dos itens"
      />
    </DiscountDialog>
  );
}

export default BulkItemDiscountDialog;
