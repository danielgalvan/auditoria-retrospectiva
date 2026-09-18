import { isPositiveCurrency } from "../../../utils/currency";
import { getBillingItemsStatusLegend } from "./billingItemsStatusLegend";

function BillingItemsTable({ table, error }) {
  const { setContainerRef, setTableRef } = table;
  return (
    <div
      ref={setContainerRef}
      className="billing-items-table-container"
      onScroll={table.syncTableScroll}
    >
      <table ref={setTableRef} className="billing-items-table">
        <thead>
          <tr>
            <th>Status</th>
            <th title="Número da conta">Conta</th>
            <th>Guia</th>
            <th>Protocolo</th>
            <th>Lote</th>
            <th>Tipo</th>
            <th>Prestador</th>
            <th title="Valor original">Vlr. original</th>
            <th title="Valor vigente">Vlr. vigente</th>
            <th title="Valor glosado">Vlr. glosado</th>
          </tr>
        </thead>
        <tbody>
          {error ? (
            <tr>
              <td colSpan="10" className="billing-items-feedback" role="alert">
                {error}
              </td>
            </tr>
          ) : (
            table.paginatedItems.map((item) => (
              <BillingItemRow
                key={item.number}
                item={item}
                selected={item.number === table.selectedItemNumber}
                onSelect={table.selectItem}
              />
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
function BillingItemRow({ item, selected, onSelect }) {
  const status = getBillingItemsStatusLegend(item.statusLegend);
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
      <td className="account-status-cell">
        {status && (
          <span
            className="account-status-indicator"
            style={{ "--status-color": status.color }}
            title={status.label}
            aria-label={status.label}
          />
        )}
      </td>
      <td>{item.number}</td>
      <td>{item.guideNumber || "—"}</td>
      <td>{item.protocolNumber || "—"}</td>
      <td>{item.batch}</td>
      <td>{item.type}</td>
      <td>{item.provider}</td>
      <td>{item.originalValue}</td>
      <td>{item.currentValue}</td>
      <td className={isPositiveCurrency(item.auditedValue) ? "discount-value" : ""}>
        {item.auditedValue}
      </td>
    </tr>
  );
}
export default BillingItemsTable;
