import { AUDIT_STATUS_BY_VALUE } from "../../constants/auditStatuses";
import { formatCurrency, isPositiveCurrency } from "../../utils/currency";
import { EMPTY_VALUE } from "../../utils/displayValue";

export function AuditStatusCell({ status }) {
  const statusDefinition = AUDIT_STATUS_BY_VALUE[status];
  const color = statusDefinition?.color || "#a4a4a4";

  return (
    <span
      className="audit-status-indicator"
      style={{ "--status-color": color }}
      title={status || EMPTY_VALUE}
      aria-label={status || EMPTY_VALUE}
    />
  );
}

export function AuditCurrencyCell({ value, variant = "" }) {
  const amount = formatCurrency(value).replace("R$", "").trim();

  return (
    <span className={`currency-value ${variant}`}>
      <span>R$</span>
      <strong>{amount}</strong>
    </span>
  );
}

export function AuditDiscountCell({ value }) {
  return <AuditCurrencyCell value={value} variant={isPositiveCurrency(value) ? "discount" : ""} />;
}
