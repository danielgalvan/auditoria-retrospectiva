import ItemDiscountActions from "../actions/discounts/item/ItemDiscountActions";
import BillingItemCheckCell from "./BillingItemCheckCell";
import BillingItemSelectionCell from "../selection/BillingItemSelectionCell";
import { useAuditValuesVisibility } from "../../../contexts/interfaceConfiguration";
import { useBillingItemSelection } from "../selection/useBillingItemSelection";

function AccountGuideItemsTable({
  account,
  columns,
  tableClassName,
  selectedItem,
  onSelectItem,
  isTotalDiscounted,
  onDiscountItem,
  isReadOnly,
  checkedByKey,
  onToggleItemCheck,
  isChecklistLoading,
  checklistError,
  isChecklistUpdating,
}) {
  const showAuditValues = useAuditValuesVisibility();
  const { hasSelection: hasBulkSelection } = useBillingItemSelection();
  const visibleColumns = showAuditValues ? columns : columns.filter((column) => !column.isCurrency);

  return (
    <div className="account-guide-table-wrap account-item-table-scroll">
      <table className={`account-guide-table procedure-table ${tableClassName}`}>
        <thead>
          <tr>
            <th title="Selecione itens para glosar ou reverter glosas em lote">Selecionar</th>
            <th title="Marque os itens que já foram conferidos">Conferido</th>
            {visibleColumns.map((column) => (
              <th key={column.label} title={column.title} className={column.headerClassName || ""}>
                {column.label}
              </th>
            ))}
            {!isTotalDiscounted && <th className="billing-item-actions-cell">Ações</th>}
          </tr>
        </thead>
        <tbody>
          {account.items.map((item) => {
            const itemId = `${account.number}-${item.id || item.number}`;
            return (
              <tr
                key={item.id || item.number}
                className={selectedItem === itemId ? "is-selected" : ""}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelectItem(itemId, item);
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
                {visibleColumns.map((column) => (
                  <td key={column.label} className={column.className?.(item) || ""}>
                    {column.value(item)}
                  </td>
                ))}
                {!isTotalDiscounted && (
                  <td className="billing-item-actions-cell">
                    <ItemDiscountActions
                      item={item}
                      onDiscountItem={(selectedItem) =>
                        onDiscountItem({
                          ...selectedItem,
                          accountNumber: selectedItem.accountNumber ?? account.number,
                        })
                      }
                      isReadOnly={isReadOnly}
                      hideActions={hasBulkSelection}
                    />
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

export default AccountGuideItemsTable;
