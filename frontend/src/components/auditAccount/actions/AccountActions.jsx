import { useState } from "react";

import TotalDiscountDialog from "./TotalDiscountDialog";
import "./AccountActions.css";

function AccountActions({
  isTotalDiscounted,
  totalDiscountDetails,
  onApplyTotalDiscount,
  onRevertTotalDiscount,
}) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  function confirmTotalDiscount(details) {
    setIsDialogOpen(false);
    onApplyTotalDiscount(details);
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
            onClick={onRevertTotalDiscount}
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

      {isTotalDiscounted && totalDiscountDetails && (
        <section className="total-discount-summary" aria-label="Dados da glosa total">
          <strong>Glosa Total aplicada</strong>
          <span>
            <b>Motivo:</b> {totalDiscountDetails.reasonDescription}
          </span>
          <span>
            <b>Observações:</b> {totalDiscountDetails.notes}
          </span>
        </section>
      )}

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
