import ItemDiscountActions from "../actions/discounts/item/ItemDiscountActions";
import BillingItemCheckCell from "./BillingItemCheckCell";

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
  return (
    <div className="account-guide-table-wrap account-item-table-scroll">
      <table className={`account-guide-table procedure-table ${tableClassName}`}>
        <thead>
          <tr>
            <th title="Marque os itens que já foram conferidos">Conferido</th>
            {columns.map((column) => (
              <th key={column.label} title={column.title} className={column.headerClassName || ""}>
                {column.label}
              </th>
            ))}
            {!isTotalDiscounted && <th>Ações</th>}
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
                {columns.map((column) => (
                  <td key={column.label} className={column.className?.(item) || ""}>
                    {column.value(item)}
                  </td>
                ))}
                {!isTotalDiscounted && (
                  <td>
                    <ItemDiscountActions
                      item={item}
                      onDiscountItem={onDiscountItem}
                      isReadOnly={isReadOnly}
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
