import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";
import { formatCurrency, isPositiveCurrency } from "../../../utils/currency";
import ItemDiscountHistory from "../actions/discounts/history/ItemDiscountHistory";
import BillingItemCheckCell from "../shared/BillingItemCheckCell";
import BillingItemSelectionCell from "../selection/BillingItemSelectionCell";
import BillingItemAlerts from "../shared/BillingItemAlerts";
import { useBillingItemChecklistContext } from "../checklist/useBillingItemChecklistContext";
import { useAuditValuesVisibility } from "../../../contexts/interfaceConfiguration";

function DiscountedItemsTable({
  account,
  isReadOnly,
  isTotalDiscounted,
  onDiscountItem,
  onSelectOccurrenceItem,
  onOpenOccurrences,
  selectedItem,
  setSelectedItem,
}) {
  const showAuditValues = useAuditValuesVisibility();
  const {
    checkedByKey,
    toggleItem: onToggleItemCheck,
    isLoading: isChecklistLoading,
    error: checklistError,
    isUpdating: isChecklistUpdating,
  } = useBillingItemChecklistContext();

  return (
    <div className="account-guide-table-wrap discounted-items-table-wrap">
      <table className="account-guide-table discounted-items-table">
        <thead>
          <tr>
            <th title="Selecione itens para glosar ou reverter glosas em lote">Selecionar</th>
            <th title="Marque os itens que já foram conferidos">Conferido</th>
            <th>Guia</th>
            <th title="Indica itens com ocorrências" className="billing-item-occurrence-alert-cell">
              Alertas
            </th>
            <th>Origem</th>
            <th>Data/hora</th>
            <th>Tabela</th>
            <th>Código</th>
            <th>Descrição</th>
            <th>Qtd. cobrada</th>
            {showAuditValues && <th>Valor total</th>}
            <th title="Quantidade glosada no item">Qtd. glosas</th>
            {showAuditValues && <th>Valor glosa total</th>}
            <th>Qtd. autorizada</th>
            <th title="S: quantidade pendente igual a zero. N: quantidade pendente maior que zero.">
              Analisado
            </th>
            {showAuditValues && <th>Valor final</th>}
            {!isTotalDiscounted && <th className="billing-item-actions-cell">Ações</th>}
          </tr>
        </thead>
        <tbody>
          {account.items.map((item) => (
            <tr
              key={item.id}
              className={selectedItem === item.id ? "is-selected" : ""}
              onClick={(event) => {
                event.stopPropagation();
                setSelectedItem(item.id);
                onSelectOccurrenceItem?.(item);
              }}
            >
              <BillingItemSelectionCell
                item={item}
                accountNumber={account.number}
                isReadOnly={isReadOnly}
                isTotalDiscounted={isTotalDiscounted}
              />
              <BillingItemCheckCell
                item={item}
                checkedByKey={checkedByKey}
                onToggle={onToggleItemCheck}
                isLoading={isChecklistLoading}
                hasError={Boolean(checklistError)}
                isUpdating={isChecklistUpdating}
                isReadOnly={isReadOnly}
                isTotalDiscounted={isTotalDiscounted}
              />
              <td>{item.guideNumber || "—"}</td>
              <td className="billing-item-occurrence-alert-cell">
                <BillingItemAlerts
                  item={item}
                  accountNumber={account.number}
                  onOpenOccurrences={onOpenOccurrences}
                />
              </td>
              <td>{item.originTab}</td>
              <td>{[item.date, item.startTime].filter(Boolean).join(" ") || "—"}</td>
              <td>{item.tableDescription || item.table || "—"}</td>
              <td>{item.number || "—"}</td>
              <td>
                <span className="account-item-description" title={item.type || undefined}>
                  {item.type || "—"}
                </span>
              </td>
              <td>{item.billedQuantity}</td>
              {showAuditValues && <td>{formatCurrency(item.currentValue)}</td>}
              <td>{item.discountedItemQuantity ?? 0}</td>
              {showAuditValues && (
                <td className={isPositiveCurrency(item.auditedValue) ? "discount-value" : ""}>
                  {formatCurrency(item.auditedValue)}
                </td>
              )}
              <td>{item.finalQuantity}</td>
              <td>{item.isAnalyzed ? "S" : "N"}</td>
              {showAuditValues && (
                <td className="final-value">{formatCurrency(item.finalValue)}</td>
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
                      onDiscountItem(item);
                    }}
                  >
                    Alterar glosa
                  </button>
                  <button
                    type="button"
                    className="item-discount-button item-discount-revert-button"
                    disabled={isReadOnly}
                    title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
                    onClick={(event) => {
                      event.stopPropagation();
                      onDiscountItem({ ...item, revertDiscount: true });
                    }}
                  >
                    Reverter glosa
                  </button>
                  <ItemDiscountHistory item={item} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default DiscountedItemsTable;
