import { useState } from "react";
import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";

import { formatCurrency, isPositiveCurrency } from "../../../utils/currency";
import AccountFooter from "../footer/AccountFooter";
import "../general/AccountGeneral.css";
import "./AccountDiscountedItems.css";
import ItemDiscountHistory from "../actions/ItemDiscountHistory";

function AccountDiscountedItems({
  items = [],
  isTotalDiscounted,
  onDiscountItem,
  onSelectOccurrenceItem,
  isReadOnly = false,
}) {
  const [selectedItem, setSelectedItem] = useState(null);

  return (
    <section
      className="account-general discounted-items"
      aria-label="Itens glosados"
      onClick={() => setSelectedItem(null)}
    >
      <div className="account-guide-table-wrap discounted-items-table-wrap">
        <table className="account-guide-table discounted-items-table">
          <thead>
            <tr>
              <th>Origem</th>
              <th>Data/hora</th>
              <th>Tabela</th>
              <th>Código</th>
              <th>Descrição</th>
              <th>Qtd. cobrada</th>
              <th>Valor total</th>
              <th>Qtd. item glosa</th>
              <th>Valor glosa total</th>
              <th>Qtd. autorizada</th>
              <th>Valor final</th>
              {!isTotalDiscounted && <th>Ações</th>}
            </tr>
          </thead>
          <tbody>
            {items.length ? (
              items.map((item) => (
                <tr
                  key={item.id}
                  className={selectedItem === item.id ? "is-selected" : ""}
                  onClick={(event) => {
                    event.stopPropagation();
                    setSelectedItem(item.id);
                    onSelectOccurrenceItem?.(item);
                  }}
                >
                  <td>{item.originTab}</td>
                  <td>{[item.date, item.startTime].filter(Boolean).join(" ") || "—"}</td>
                  <td>{item.tableDescription || item.table || "—"}</td>
                  <td>{item.number || "—"}</td>
                  <td>{item.type || "—"}</td>
                  <td>{item.billedQuantity}</td>
                  <td>{formatCurrency(item.currentValue)}</td>
                  <td>{item.discountedItemQuantity ?? 0}</td>
                  <td className={isPositiveCurrency(item.auditedValue) ? "discount-value" : ""}>
                    {formatCurrency(item.auditedValue)}
                  </td>
                  <td>{item.finalQuantity}</td>
                  <td className="final-value">{formatCurrency(item.finalValue)}</td>
                  {!isTotalDiscounted && (
                    <td>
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
              ))
            ) : (
              <tr>
                <td colSpan={isTotalDiscounted ? 11 : 12} className="empty-guide-cell">
                  Nenhum item glosado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <AccountFooter items={items} />
    </section>
  );
}

export default AccountDiscountedItems;
