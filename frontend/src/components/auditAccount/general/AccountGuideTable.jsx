import { isPositiveCurrency } from "../../../utils/currency";
import { formatOptionalCurrency } from "../../../utils/billingTotals";
import ItemDiscountActions from "../actions/discounts/item/ItemDiscountActions";
import BillingItemCheckCell from "../shared/BillingItemCheckCell";
import BillingItemSelectionCell from "../selection/BillingItemSelectionCell";
import BillingItemAlerts from "../shared/BillingItemAlerts";
import { getPendingIssueItemKey } from "../pendingIssues/pendingIssueIdentity";
import { useAuditValuesVisibility } from "../../../contexts/interfaceConfiguration";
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

  return (
    <div className="account-guide-table-wrap account-item-table-scroll">
      <table className="account-guide-table">
        <thead>
          <tr>
            <th title="Selecione itens para glosar ou reverter glosas em lote">Selecionar</th>
            <th title="Marque os itens que já foram conferidos">Conferido</th>
            <th>Data/hora</th>
            <th title="Indica itens com ocorrências" className="billing-item-occurrence-alert-cell">
              Alertas
            </th>
            <th>Guia</th>
            <th>Tabela</th>
            <th>Código</th>
            <th>Descrição</th>
            {showAuditValues && <th title="Valor unitário">Valor unit.</th>}
            <th title="Quantidade cobrada">Qtd. cobrada</th>
            {showAuditValues && <th>Valor total</th>}
            <th title="Quantidade de itens glosados">Qtd. item glosa</th>
            {showAuditValues && <th>Valor glosa total</th>}
            <th title="Quantidade autorizada">Qtd. autorizada</th>
            <th title="S: quantidade pendente igual a zero. N: quantidade pendente maior que zero.">
              Analisado
            </th>
            {showAuditValues && <th>Valor final</th>}
            {!isTotalDiscounted && <th>Ações</th>}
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
              <td
                colSpan={(isTotalDiscounted ? 15 : 16) - (showAuditValues ? 0 : 4)}
                className="empty-guide-cell"
              >
                Informar Valor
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
      <BillingItemSelectionCell
        item={item}
        accountNumber={accountNumber}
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
      <td>
        {item.date} {item.startTime}
      </td>
      <td className="billing-item-occurrence-alert-cell">
        <BillingItemAlerts
          item={item}
          accountNumber={accountNumber}
          onOpenOccurrences={onOpenOccurrences}
        />
      </td>
      <td>{item.guideNumber || "—"}</td>
      <td>{item.tableDescription || item.table}</td>
      <td>{item.number}</td>
      <td>{item.type}</td>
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
        <td>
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
