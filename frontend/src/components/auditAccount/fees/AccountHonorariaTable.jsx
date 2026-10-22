import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";
import { isPositiveCurrency } from "../../../utils/currency";
import { formatOptionalCurrency } from "../../../utils/billingTotals";
import ItemDiscountHistory from "../actions/discounts/history/ItemDiscountHistory";
import BillingItemAlerts from "../shared/BillingItemAlerts";
import BillingItemSelectionCell from "../selection/BillingItemSelectionCell";
import { useAuditValuesVisibility } from "../../../contexts/interfaceConfiguration";

function AccountHonorariaTable({
  accountNumber,
  items,
  selectedItem,
  onSelect,
  onSelectOccurrenceItem,
  onOpenOccurrences,
  isTotalDiscounted,
  onDiscountItem,
  isReadOnly,
}) {
  const showAuditValues = useAuditValuesVisibility();

  return (
    <div className="account-guide-table-wrap">
      <table className="account-guide-table honoraria-table">
        <thead>
          <tr>
            <th title="Selecione itens para glosar ou reverter glosas em lote">Selecionar</th>
            <th>Guia</th>
            <th title="Indica itens com ocorrências" className="billing-item-occurrence-alert-cell">
              Alertas
            </th>
            <th>Procedimento</th>
            <th>Descrição</th>
            <th>Prestador executor</th>
            <th>Grau participação</th>
            <th>Qtd. liberada</th>
            {showAuditValues && <th>Valor total</th>}
            {showAuditValues && <th>Valor glosa total</th>}
            {showAuditValues && <th>Valor final</th>}
            {!isTotalDiscounted && <th className="billing-item-actions-cell">Ações</th>}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const itemId = `${accountNumber}-${item.id}`;
            return (
              <tr
                key={item.id}
                className={selectedItem === itemId ? "is-selected" : ""}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect(itemId);
                  onSelectOccurrenceItem?.(item);
                }}
              >
                <BillingItemSelectionCell
                  item={item}
                  accountNumber={accountNumber}
                  isReadOnly={isReadOnly}
                  isTotalDiscounted={isTotalDiscounted}
                />
                <td>{item.guideNumber || "—"}</td>
                <td className="billing-item-occurrence-alert-cell">
                  <BillingItemAlerts
                    item={item}
                    accountNumber={accountNumber}
                    onOpenOccurrences={onOpenOccurrences}
                  />
                </td>
                <td>{item.procedureCode || "—"}</td>
                <td>
                  <span
                    className="account-item-description"
                    title={item.procedureDescription || undefined}
                  >
                    {item.procedureDescription || "—"}
                  </span>
                </td>
                <td>{item.professionalName || "—"}</td>
                <td>{item.participationDegree || item.participationCode || "—"}</td>
                <td>{item.billedQuantity}</td>
                {showAuditValues && <td>{formatOptionalCurrency(item.currentValue)}</td>}
                {showAuditValues && (
                  <td className={isPositiveCurrency(item.auditedValue) ? "discount-value" : ""}>
                    {formatOptionalCurrency(item.auditedValue)}
                  </td>
                )}
                {showAuditValues && (
                  <td className={isPositiveCurrency(item.finalValue) ? "final-value" : ""}>
                    {formatOptionalCurrency(item.finalValue)}
                  </td>
                )}
                {!isTotalDiscounted && (
                  <td className="billing-item-actions-cell">
                    <button
                      type="button"
                      className="item-discount-button"
                      disabled={isReadOnly}
                      title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
                      onClick={(event) => {
                        event.stopPropagation();
                        onDiscountItem({ ...item, unitValue: item.currentValue });
                      }}
                    >
                      Glosar Item
                    </button>
                    <ItemDiscountHistory item={item} />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default AccountHonorariaTable;
