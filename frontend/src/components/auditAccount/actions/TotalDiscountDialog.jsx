import { useEffect, useState } from "react";
import { getAvailableDenialReasons } from "../../../services/denialReasonsService";
import DiscountDialog from "./DiscountDialog";

function TotalDiscountDialog({ onClose, onConfirm }) {
  const [reasons, setReasons] = useState([]);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    getAvailableDenialReasons()
      .then(setReasons)
      .catch(() => setError("Não foi possível carregar os motivos de glosa."));
  }, []);

  const canConfirm = Boolean(reason && notes.trim());
  const selectedReason = reasons.find((item) => String(item.nr_sequencia) === reason);

  return (
    <DiscountDialog
      title="Glosa Total"
      onClose={onClose}
      onConfirm={() =>
        onConfirm({
          reason,
          reasonDescription: selectedReason?.ds_motivo ?? "",
          notes: notes.trim(),
        })
      }
      confirmDisabled={!canConfirm}
      confirmLabel="Confirmar Glosa Total"
    >
      <label>
        <span>Motivo da glosa</span>
        <select value={reason} onChange={(event) => setReason(event.target.value)}>
          <option value="">Selecione...</option>
          {reasons.map((item) => (
            <option key={item.nr_sequencia} value={item.nr_sequencia}>
              {item.ds_motivo}
            </option>
          ))}
        </select>
      </label>

      <label>
        <span>Observações</span>
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Informe as observações da glosa total"
        />
      </label>

      {error && <p className="discount-dialog__error">{error}</p>}
    </DiscountDialog>
  );
}

export default TotalDiscountDialog;
