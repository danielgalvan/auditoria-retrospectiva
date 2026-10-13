import { useState } from "react";

import AppDialog from "../../../../dialog/AppDialog";
import "../item/ItemDiscountActions.css";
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
        <AppDialog
          title="Histórico da glosa"
          className="item-discount-history"
          onClose={() => setIsOpen(false)}
          footer={
            <button type="button" onClick={() => setIsOpen(false)}>
              Fechar
            </button>
          }
        >
          <div className="item-discount-history-list">
            {[...history].reverse().map((entry, index) => (
              <div className="item-discount-history-entry" key={`${entry.date}-${index}`}>
                <div>
                  <strong>{entry.action}</strong>
                  <time>{entry.date}</time>
                </div>
                <span>
                  <b>Motivo:</b> {entry.reasonDescription || "Sem motivo informado"}
                </span>
                {entry.tissReasonDescription && (
                  <span>
                    <b>Motivo TISS:</b> {entry.tissReasonCode} — {entry.tissReasonDescription}
                  </span>
                )}
                {entry.notes && <p>{entry.notes}</p>}
                <small>
                  Quantidade: {entry.quantity} · Valor: {entry.value}
                </small>
              </div>
            ))}
          </div>
        </AppDialog>
      )}
    </>
  );
}

export default ItemDiscountHistory;
