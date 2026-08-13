import "./BillingItems.css";

function BillingItems({ items }) {
  return (
    <section className="billing-items-card">
      <div className="billing-items-header">
        <h2>Itens faturados</h2>

        <button
          type="button"
          className="refresh-button"
        >
          ↻ Atualizar
        </button>
      </div>

      <div className="billing-items-table-container">
        <table className="billing-items-table">
          <thead>
            <tr>
              <th>Avisos</th>
              <th>Nº</th>
              <th>Lote</th>
              <th>Tipo</th>
              <th>Prestador</th>
              <th>Vlr. original</th>
              <th>Vlr. vigente</th>
              <th>Vlr. glosado</th>
              <th>Ações</th>
            </tr>
          </thead>

          <tbody>
            {items.map((item) => (
              <tr key={item.number}>
                <td className={`notice-cell ${item.notice || ""}`}>
                  {getNoticeIcon(item.notice)}
                </td>

                <td>{item.number}</td>
                <td>{item.batch}</td>
                <td>{item.type}</td>
                <td>{item.provider}</td>
                <td>{item.originalValue}</td>
                <td>{item.currentValue}</td>

                <td
                  className={
                    item.auditedValue === "R$ 0,00"
                      ? ""
                      : "discount-value"
                  }
                >
                  {item.auditedValue}
                </td>

                <td>
                  <button
                    type="button"
                    className="item-action"
                    aria-label={`Abrir item ${item.number}`}
                  >
                    ◫
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function getNoticeIcon(notice) {
  if (notice === "warning") {
    return "⚠";
  }

  if (notice === "error") {
    return "⊗";
  }

  return "";
}

export default BillingItems;