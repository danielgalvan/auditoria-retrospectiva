import { formatCurrency } from "../../../../../utils/currency";

function ItemDiscountQuantityFields({
  showAuditValues,
  isReleasedQuantityInput,
  totalQuantity,
  totalValue,
  currentDiscountedQuantity,
  currentReleasedQuantity,
  discountValue,
  finalValue,
  quantityInputs,
  isTotalItemDiscount,
  onQuantityChange,
  onTotalItemDiscountChange,
}) {
  const quantityClass = showAuditValues ? "" : " item-discount-values--quantities-only";

  return (
    <>
      <div className={`item-discount-values${quantityClass}`}>
        <ReadOnlyField label="Quantidade apresentada" value={String(totalQuantity)} />
        {showAuditValues && (
          <ReadOnlyField label="Valor total item" value={formatCurrency(totalValue)} />
        )}
      </div>

      <div
        className={`item-discount-entry-values${showAuditValues ? "" : " item-discount-entry-values--quantities-only"}`}
      >
        {isReleasedQuantityInput ? (
          <ReadOnlyField label="Quantidade glosada" value={String(currentDiscountedQuantity)} />
        ) : (
          <QuantityInputField
            label="Quantidade glosada"
            min="0"
            max={totalQuantity}
            value={quantityInputs.discounted}
            onChange={onQuantityChange}
            step="0.0001"
            readOnly={isTotalItemDiscount}
          />
        )}
        {showAuditValues && (
          <ReadOnlyField label="Valor glosa total" value={formatCurrency(discountValue)} />
        )}
        <label className="item-discount-checkbox">
          <input
            type="checkbox"
            checked={isTotalItemDiscount}
            onChange={onTotalItemDiscountChange}
          />
          <span>Glosar o item por completo</span>
        </label>
      </div>

      <div className={`item-discount-values${quantityClass}`}>
        {isReleasedQuantityInput ? (
          <QuantityInputField
            label="Quantidade liberada"
            min="0"
            max={totalQuantity}
            value={quantityInputs.released}
            onChange={onQuantityChange}
            step="0.0001"
            readOnly={isTotalItemDiscount}
          />
        ) : (
          <ReadOnlyField label="Quantidade liberada" value={String(currentReleasedQuantity)} />
        )}
        {showAuditValues && (
          <ReadOnlyField label="Valor final" value={formatCurrency(finalValue)} />
        )}
      </div>
    </>
  );
}

function QuantityInputField({ label, min, max, value, onChange, step = "1", readOnly = false }) {
  return (
    <label>
      <span>{label}</span>
      <input
        className="item-discount-quantity-input"
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={onChange}
        readOnly={readOnly}
      />
    </label>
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

export default ItemDiscountQuantityFields;
