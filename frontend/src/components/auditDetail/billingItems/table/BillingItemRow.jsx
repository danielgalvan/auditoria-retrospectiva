import { isPositiveCurrency } from "../../../../utils/currency";
import { renderBillingItemCell } from "./billingItemColumns";

function BillingItemRow({
  item,
  columns,
  selected,
  onSelect,
  auditNumber,
  onOpenOccurrences,
  onOpenAccountOpinions,
}) {
  return (
    <tr
      className={`billing-items-row${selected ? " is-selected" : ""}`}
      onClick={() => onSelect(item.number)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(item.number);
        }
      }}
      tabIndex={0}
      aria-selected={selected}
    >
      {columns.map((column) => (
        <td
          key={column.id}
          data-column-id={column.id}
          className={
            column.kind === "status"
              ? "account-status-cell"
              : column.kind === "discount" && isPositiveCurrency(item[column.accessor])
                ? "discount-value"
                : undefined
          }
        >
          {renderBillingItemCell(column, item, {
            auditNumber,
            onOpenOccurrences: () => onOpenOccurrences?.(item),
            onOpenAccountOpinions,
          })}
        </td>
      ))}
    </tr>
  );
}

export default BillingItemRow;
