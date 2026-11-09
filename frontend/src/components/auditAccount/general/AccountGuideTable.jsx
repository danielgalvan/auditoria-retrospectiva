import { isPositiveCurrency } from "../../../utils/currency";
import { formatOptionalCurrency } from "../../../utils/billingTotals";
import ItemDiscountActions from "../actions/discounts/item/ItemDiscountActions";
import BillingItemCheckCell from "../shared/BillingItemCheckCell";
import BillingItemSelectionCell from "../selection/BillingItemSelectionCell";
import BillingItemAlerts from "../shared/BillingItemAlerts";
import { getPendingIssueItemKey } from "../pendingIssues/pendingIssueIdentity";
import { useAuditValuesVisibility } from "../../../contexts/interfaceConfiguration";
import { displayValue } from "../../../utils/displayValue";
import { useBillingItemSelection } from "../selection/useBillingItemSelection";

function AccountGuideTable({
  accountNumber,
  items,
  selectedItem,
  onSelect,
  onOpenOccurrences,
  isTotalDiscounted,
  onDiscountItem,
  isReadOnly,
  checkedByKey = new Map(),
  onToggleItemCheck,
  isChecklistLoading = false,
  checklistError = "",
  isChecklistUpdating = false,
}) {
  const showAuditValues = useAuditValuesVisibility();
  const { hasSelection: hasBulkSelection } = useBillingItemSelection();
  const columnWidths = showAuditValues
    ? isTotalDiscounted
      ? [4.55, 4.97, 8.97, 8.28, 5.86, 4.14, 5.17, 11.1, 5.52, 5.52, 5.52, 5.86, 5.52, 7.5, 6, 5.52]
      : [3.88, 4.24, 7.65, 7.06, 5, 3.53, 4.41, 9.67, 4.71, 4.71, 4.71, 5, 4.71, 6.5, 6, 4.71, 13.5]
    : isTotalDiscounted
      ? [5.84, 6.37, 11.5, 10.62, 7.52, 5.31, 6.64, 15.6, 7.08, 7.52, 10, 6]
      : [4.78, 5.22, 9.42, 8.7, 6.16, 4.35, 5.43, 14.48, 5.8, 6.16, 8.5, 6, 15];
  const columnCount = (showAuditValues ? 16 : 12) + (isTotalDiscounted ? 0 : 1);

  return (
    <div className="account-guide-table-wrap account-item-table-scroll">
      <table
        className={`account-guide-table account-general-items-table${showAuditValues ? " with-audit-values" : ""}${isTotalDiscounted ? " without-actions" : ""}`}
      >
        <colgroup>
          {columnWidths.map((width, index) => (
            <col key={index} style={{ width: `${width}%` }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th title="Selecione itens para glosar ou reverter glosas em lote">Selecionar</th>
            <th title="Marque os itens que já foram conferidos">Conferido</th>
            <th title="Indica itens com ocorrências" className="billing-item-occurrence-alert-cell">
              Alertas
            </th>
            <th>Data/hora</th>
            <th>Guia</th>
            <th>Tabela</th>
            <th>Código</th>
            <th>Descrição</th>
            {showAuditValues && <th title="Valor unitário">Valor unit.</th>}
            <th title="Quantidade cobrada">Qtd. cobrada</th>
            {showAuditValues && <th>Valor total</th>}
            <th title="Quantidade glosada no item">Qtd. glosas</th>
            {showAuditValues && <th>Valor glosa total</th>}
            <th title="Quantidade autorizada">Qtd. autorizada</th>
            <th title="S: quantidade pendente igual a zero. N: quantidade pendente maior que zero.">
              Analisado
            </th>
            {showAuditValues && <th>Valor final</th>}
            {!isTotalDiscounted && <th className="billing-item-actions-cell">Ações</th>}
          </tr>
        </thead>
        <tbody>
          {items.length ? (
            items.map((item) => (
              <GuideTableRow
                key={item.id || item.number}
                accountNumber={accountNumber}
                item={item}
                hasBulkSelection={hasBulkSelection}
                isSelected={selectedItem === `${accountNumber}-${item.id || item.number}`}
                onSelect={onSelect}
                onOpenOccurrences={onOpenOccurrences}
                isTotalDiscounted={isTotalDiscounted}
                showAuditValues={showAuditValues}
                onDiscountItem={onDiscountItem}
                isReadOnly={isReadOnly}
                checkedByKey={checkedByKey}
                onToggleItemCheck={onToggleItemCheck}
                isChecklistLoading={isChecklistLoading}
                checklistError={checklistError}
                isChecklistUpdating={isChecklistUpdating}
              />
            ))
          ) : (
            <tr>
              <td colSpan={columnCount} className="empty-guide-cell">
                —
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function GuideTableRow({
  accountNumber,
  item,
  hasBulkSelection,
  isSelected,
  onSelect,
  onOpenOccurrences,
  isTotalDiscounted,
  showAuditValues,
  onDiscountItem,
  isReadOnly,
  checkedByKey,
  onToggleItemCheck,
  isChecklistLoading,
  checklistError,
  isChecklistUpdating,
}) {
  const itemId = `${accountNumber}-${item.id || item.number}`;
  return (
    <tr
      className={isSelected ? "is-selected" : ""}
      data-pending-issue-key={getPendingIssueItemKey(item, accountNumber)}
      data-pending-issue-selection-key={`${accountNumber}-${item.id || item.number}`}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(itemId, item);
      }}
    >
      <BillingItemSelectionCell item={item} accountNumber={accountNumber} isReadOnly={isReadOnly} />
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
      <td className="billing-item-occurrence-alert-cell">
        <BillingItemAlerts
          item={item}
          accountNumber={accountNumber}
          onOpenOccurrences={onOpenOccurrences}
        />
      </td>
      <td>
        {displayValue([item.date, item.startTime].filter(Boolean).join(" "))}
      </td>
      <td>{item.guideNumber || "—"}</td>
      <td>{item.tableDescription || item.table || "—"}</td>
      <td>{item.number}</td>
      <td title={item.type || undefined}>
        <span className="account-item-description">{displayValue(item.type)}</span>
      </td>
      {showAuditValues && <td>{item.unitValue}</td>}
      <td>{item.billedQuantity}</td>
      {showAuditValues && <td>{item.currentValue}</td>}
      <td>{item.discountedItemQuantity ?? 0}</td>
      {showAuditValues && (
        <td className={isPositiveCurrency(item.auditedValue) ? "discount-value" : ""}>
          {item.auditedValue}
        </td>
      )}
      <td>{item.finalQuantity}</td>
      <td>{item.isAnalyzed ? "S" : "N"}</td>
      {showAuditValues && (
        <td className={isPositiveCurrency(item.finalValue) ? "final-value" : ""}>
          {formatOptionalCurrency(item.finalValue)}
        </td>
      )}
      {!isTotalDiscounted && (
        <td className="billing-item-actions-cell">
          <ItemDiscountActions
            item={item}
            onDiscountItem={onDiscountItem}
            isReadOnly={isReadOnly}
            hideActions={hasBulkSelection}
          />
        </td>
      )}
    </tr>
  );
}

export default AccountGuideTable;
