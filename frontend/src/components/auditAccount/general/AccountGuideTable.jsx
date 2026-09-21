import { isPositiveCurrency } from "../../../utils/currency";
import ItemDiscountActions from "../actions/ItemDiscountActions";
import { formatItemCurrency } from "./accountGuideCalculations";

function AccountGuideTable({
  guideNumber,
  items,
  selectedItem,
  onSelect,
  isTotalDiscounted,
  onDiscountItem,
  isReadOnly,
}) {
  return (
    <div className="account-guide-table-wrap account-item-table-scroll">
      <table className="account-guide-table">
        <thead>
          <tr>
            <th>Data/hora</th>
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
                guideNumber={guideNumber}
                item={item}
                isSelected={selectedItem === `${guideNumber}-${item.number}`}
                onSelect={onSelect}
                isTotalDiscounted={isTotalDiscounted}
                onDiscountItem={onDiscountItem}
                isReadOnly={isReadOnly}
              />
            ))
          ) : (
            <tr>
              <td colSpan={isTotalDiscounted ? "12" : "13"} className="empty-guide-cell">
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
  guideNumber,
  item,
  isSelected,
  onSelect,
  isTotalDiscounted,
  onDiscountItem,
  isReadOnly,
}) {
  const itemId = `${guideNumber}-${item.number}`;
  return (
    <tr
      className={isSelected ? "is-selected" : ""}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(itemId, item);
      }}
    >
      <td>
        {item.date} {item.startTime}
      </td>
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
