import { useState } from "react";

import TotalDiscountDialog from "./TotalDiscountDialog";
import AuditObservationsDialog from "./AuditObservationsDialog";
import AccountAuthorizationsDialog from "./AccountAuthorizationsDialog";
import AccountProtocolDialog from "./AccountProtocolDialog";
import "./AccountActions.css";

function AccountActions({
  isTotalDiscounted,
  totalDiscountDetails,
  onApplyTotalDiscount,
  onRevertTotalDiscount,
  auditNumber,
  accountNumber,
  guideNumber,
  protocolNumber,
  isRefreshing,
  onRefresh,
}) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isObservationsOpen, setIsObservationsOpen] = useState(false);
  const [isAuthorizationsOpen, setIsAuthorizationsOpen] = useState(false);
  const [isProtocolOpen, setIsProtocolOpen] = useState(false);

  function confirmTotalDiscount(details) {
    setIsDialogOpen(false);
    onApplyTotalDiscount(details);
  }

  return (
    <>
      <div className="account-actions">
        <button type="button" onClick={() => setIsObservationsOpen(true)}>Observações</button>
        <button type="button" onClick={() => setIsAuthorizationsOpen(true)} disabled={!accountNumber}>Consultar autorização</button>
        <button type="button" onClick={() => setIsProtocolOpen(true)} disabled={!accountNumber}>Consultar Protocolo</button>
        <button type="button" className="refresh-button" onClick={onRefresh} disabled={isRefreshing}>
          {isRefreshing ? "Atualizando..." : "Atualizar"}
        </button>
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
      {isObservationsOpen && <AuditObservationsDialog auditNumber={auditNumber} accountNumber={accountNumber} onClose={() => setIsObservationsOpen(false)} />}
      {isAuthorizationsOpen && <AccountAuthorizationsDialog auditNumber={auditNumber} guideNumber={guideNumber} accountNumber={accountNumber} onClose={() => setIsAuthorizationsOpen(false)} />}
      {isProtocolOpen && <AccountProtocolDialog auditNumber={auditNumber} protocolNumber={protocolNumber} accountNumber={accountNumber} onClose={() => setIsProtocolOpen(false)} />}
    </>
  );
}

export default AccountActions;
