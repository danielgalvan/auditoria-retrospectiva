import { useEffect, useState } from "react";
import { getAvailableDenialReasons } from "../../../services/denialReasonsService";
import "./TotalDiscountDialog.css";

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
  const selectedReason = reasons.find(
    (item) => String(item.nr_sequencia) === reason,
  );

  return (
    <div className="total-discount-backdrop" role="presentation">
      <section
        className="total-discount-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="total-discount-title"
      >
        <header className="total-discount-dialog-header">
          <h2 id="total-discount-title">Glosa Total</h2>
          <button type="button" onClick={onClose} aria-label="Fechar">
            ×
          </button>
        </header>

        <div className="total-discount-dialog-content">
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

          {error && <p className="total-discount-error">{error}</p>}
        </div>

        <footer className="total-discount-dialog-footer">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="confirm-total-discount"
            onClick={() =>
              onConfirm({
                reason,
                reasonDescription: selectedReason?.ds_motivo ?? "",
                notes: notes.trim(),
              })
            }
            disabled={!canConfirm}
          >
            Confirmar Glosa Total
          </button>
        </footer>
      </section>
    </div>
  );
}

export default TotalDiscountDialog;
