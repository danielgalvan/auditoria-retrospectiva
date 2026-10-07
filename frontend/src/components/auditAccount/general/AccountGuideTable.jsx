import { isPositiveCurrency } from "../../../utils/currency";
import ItemDiscountActions from "../actions/ItemDiscountActions";
import { formatItemCurrency } from "./accountGuideCalculations";
import BillingItemCheckCell from "../shared/BillingItemCheckCell";
import OccurrenceAlert from "../shared/OccurrenceAlert";

function AccountGuideTable({
  accountNumber,
  items,
  selectedItem,
  onSelect,
  isTotalDiscounted,
  onDiscountItem,
  isReadOnly,
  checkedByKey = new Map(),
  onToggleItemCheck,
  isChecklistLoading = false,
  checklistError = "",
  isChecklistUpdating = false,
}) {
  return (
    <div className="account-guide-table-wrap account-item-table-scroll">
      <table className="account-guide-table">
        <thead>
          <tr>
            <th title="Marque os itens que já foram conferidos">Conferido</th>
            <th>Data/hora</th>
            <th title="Indica itens com ocorrências" className="billing-item-occurrence-alert-cell">
              Alertas
            </th>
            <th>Guia</th>
            <th>Tabela</th>
            <th>Código</th>
            <th>Descrição</th>
            <th title="Valor unitário">Valor unit.</th>
            <th>Porte</th>
            <th title="Quantidade cobrada">Qtd. cobrada</th>
            <th>Valor total</th>
            <th title="Quantidade de itens glosados">Qtd. item glosa</th>
            <th>Valor glosa total</th>
            <th title="Quantidade autorizada">Qtd. autorizada</th>
            <th>Valor final</th>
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
                isSelected={selectedItem === `${accountNumber}-${item.id || item.number}`}
                onSelect={onSelect}
                isTotalDiscounted={isTotalDiscounted}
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
              <td colSpan={isTotalDiscounted ? "15" : "16"} className="empty-guide-cell">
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
  isSelected,
  onSelect,
  isTotalDiscounted,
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
      onClick={(event) => {
        event.stopPropagation();
        onSelect(itemId, item);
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
      <td>
        {item.date} {item.startTime}
      </td>
      <td className="billing-item-occurrence-alert-cell">
        <OccurrenceAlert count={item.occurrenceCount} />
      </td>
      <td>{item.guideNumber || "—"}</td>
      <td>{item.tableDescription || item.table}</td>
      <td>{item.number}</td>
      <td>{item.type}</td>
      <td>{item.unitValue}</td>
      <td>{item.port}</td>
      <td>{item.billedQuantity}</td>
      <td>{item.currentValue}</td>
      <td>{item.discountedItemQuantity ?? 0}</td>
      <td className={isPositiveCurrency(item.auditedValue) ? "discount-value" : ""}>
        {item.auditedValue}
      </td>
      <td>{item.finalQuantity}</td>
      <td className={isPositiveCurrency(item.finalValue) ? "final-value" : ""}>
        {formatItemCurrency(item.finalValue)}
      </td>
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
}

export default AccountGuideTable;
