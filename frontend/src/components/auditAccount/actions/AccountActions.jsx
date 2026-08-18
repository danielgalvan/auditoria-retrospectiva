import { useState } from "react";

import TotalDiscountDialog from "./TotalDiscountDialog";
import "./AccountActions.css";

function AccountActions({ isTotalDiscounted, onToggleTotalDiscount }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  function confirmTotalDiscount() {
    setIsDialogOpen(false);
    onToggleTotalDiscount();
  }

  return (
    <>
      <div className="account-actions">
        <button type="button">Visualizar observações</button>
        <button type="button">Consultar autorização</button>
        <button type="button">Pesquisar protocolos</button>
        <button type="button">Atualizar</button>
        {isTotalDiscounted ? (
          <button
            type="button"
            className="revert-total-discount"
            onClick={onToggleTotalDiscount}
          >
            Reverter Glosa Total
          </button>
        ) : (
          <button
            type="button"
            className="total-discount"
            onClick={() => setIsDialogOpen(true)}
          >
            Glosa Total
          </button>
        )}
      </div>

      {isDialogOpen && (
        <TotalDiscountDialog
          onClose={() => setIsDialogOpen(false)}
          onConfirm={confirmTotalDiscount}
        />
      )}
    </>
  );
}

export default AccountActions;
