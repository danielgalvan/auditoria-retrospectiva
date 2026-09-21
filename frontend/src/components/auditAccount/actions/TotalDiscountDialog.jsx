import { useState } from "react";
import DiscountDialog from "./DiscountDialog";

function TotalDiscountDialog({ onClose, onConfirm }) {
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  const canConfirm = Boolean(reason && notes.trim());

  return (
    <DiscountDialog
      title="Glosa Total"
      onClose={onClose}
      onConfirm={() =>
        onConfirm({
          reason,
          reasonDescription: reason.trim(),
          notes: notes.trim(),
        })
      }
      confirmDisabled={!canConfirm}
      confirmLabel="Confirmar Glosa Total"
    >
      <label>
        <span>Motivo da glosa</span>
        <input
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Informe o motivo da glosa"
        />
      </label>

      <label>
        <span>Observações</span>
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Informe as observações da glosa total"
        />
      </label>
    </DiscountDialog>
  );
}

export default TotalDiscountDialog;
