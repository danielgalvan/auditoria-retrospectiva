import { useEffect, useState } from "react";
import { getAvailableDenialReasons } from "../../../services/denialReasonsService";
import { formatCurrency, parseCurrency } from "../../../utils/currency";
import DiscountDialog from "./DiscountDialog";

function ItemDiscountDialog({ item, onClose, onConfirm }) {
  const [reasons, setReasons] = useState([]);
  const [reason, setReason] = useState(item.discountReason || "");
  const [notes, setNotes] = useState(item.discountNotes || "");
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
  const selectedReason = reasons.find(
    (availableReason) => String(availableReason.nr_sequencia) === reason,
  );
  const currentDiscountedQuantity = Number(discountedQuantity) || 0;
  const discountValue = isTotalItemDiscount ? totalValue : currentDiscountedQuantity * unitValue;
  const authorizedQuantity = totalQuantity - currentDiscountedQuantity;
  const finalValue = totalValue - discountValue;
  const canConfirm = Boolean(reason && notes.trim() && currentDiscountedQuantity > 0);

  useEffect(() => {
    getAvailableDenialReasons()
      .then(setReasons)
      .catch(() => setError("Não foi possível carregar os motivos de glosa."));
  }, []);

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
          reason,
          reasonDescription: selectedReason?.ds_motivo ?? "",
          notes: notes.trim(),
          discountedQuantity: currentDiscountedQuantity,
        })
      }
      confirmDisabled={!canConfirm}
      confirmLabel="Confirmar Glosa Item"
    >
      <label>
        <span>Motivo da glosa</span>
        <select value={reason} onChange={(event) => setReason(event.target.value)}>
          <option value="">Selecione...</option>
          {reasons.map((availableReason) => (
            <option key={availableReason.nr_sequencia} value={availableReason.nr_sequencia}>
              {availableReason.ds_motivo}
            </option>
          ))}
        </select>
      </label>

      <div className="item-discount-values">
        <ReadOnlyField label="Quantidade total item" value={String(totalQuantity)} />
        <ReadOnlyField label="Valor total item" value={formatCurrency(totalValue)} />
      </div>

      <div className="item-discount-entry-values">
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

        <ReadOnlyField label="Valor glosa total" value={formatCurrency(discountValue)} />

        <label className="item-discount-checkbox">
          <input
            type="checkbox"
            checked={isTotalItemDiscount}
            onChange={handleTotalItemDiscountChange}
          />
          Glosa total item
        </label>
      </div>

      <div className="item-discount-values">
        <ReadOnlyField
          label="Quantidade autorizada"
          value={String(Math.max(0, authorizedQuantity))}
        />
        <ReadOnlyField label="Valor final" value={formatCurrency(Math.max(0, finalValue))} />
      </div>

      <label>
        <span>Observações</span>
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Informe as observações da glosa do item"
        />
      </label>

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
