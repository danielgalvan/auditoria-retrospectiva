import { useState } from "react";

import "./ItemDiscountActions.css";
import "./ItemDiscountHistory.css";

function ItemDiscountHistory({ item }) {
  const [isOpen, setIsOpen] = useState(false);
  const history = item.discountHistory || [];

  if (!history.length) return null;

  return (
    <>
      <button
        type="button"
        className="item-discount-history-button"
        onClick={(event) => {
          event.stopPropagation();
          setIsOpen((open) => !open);
        }}
      >
        Histórico
      </button>
      {isOpen && (
        <div className="item-discount-history-backdrop" onClick={(event) => event.stopPropagation()}>
          <section className="item-discount-history" role="dialog" aria-modal="true" aria-labelledby="item-history-title">
            <header>
              <h2 id="item-history-title">Histórico da glosa</h2>
              <button type="button" onClick={() => setIsOpen(false)} aria-label="Fechar">
                ×
              </button>
            </header>
            <div className="item-discount-history-list">
              {[...history].reverse().map((entry, index) => (
                <div className="item-discount-history-entry" key={`${entry.date}-${index}`}>
                  <div>
                    <strong>{entry.action}</strong>
                    <time>{entry.date}</time>
                  </div>
                  <span>{entry.reasonDescription || "Sem motivo informado"}</span>
                  {entry.notes && <p>{entry.notes}</p>}
                  <small>
                    Quantidade: {entry.quantity} · Valor: {entry.value}
                  </small>
                </div>
              ))}
            </div>
            <footer>
              <button type="button" onClick={() => setIsOpen(false)}>Fechar</button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}

export default ItemDiscountHistory;
