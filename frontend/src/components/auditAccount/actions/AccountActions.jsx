import { useState } from "react";
import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";

import TotalDiscountDialog from "./TotalDiscountDialog";
import AuditObservationsDialog from "./AuditObservationsDialog";
import AccountAuthorizationsDialog from "./AccountAuthorizationsDialog";
import AccountProtocolDialog from "./AccountProtocolDialog";
import AccountAttachmentsDialog from "./AccountAttachmentsDialog";
import AuditFinalizeAction from "../../auditDetail/AuditFinalizeAction";
import "./AccountActions.css";

let interchangeReportWindow = null;

function AccountActions({
  isTotalDiscounted,
  totalDiscountDetails,
  onApplyTotalDiscount,
  onRevertTotalDiscount,
  auditNumber,
  accountNumber,
  beneficiaryType,
  isRefreshing,
  onRefresh,
  editability = {},
  isReadOnly = false,
  itemChecklist,
}) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isObservationsOpen, setIsObservationsOpen] = useState(false);
  const [isAuthorizationsOpen, setIsAuthorizationsOpen] = useState(false);
  const [isProtocolOpen, setIsProtocolOpen] = useState(false);
  const [isAttachmentsOpen, setIsAttachmentsOpen] = useState(false);

  async function confirmTotalDiscount(details) {
    if (isReadOnly || itemChecklist?.isLoading || itemChecklist?.isUpdating) return;
    setIsDialogOpen(false);
    onApplyTotalDiscount(details);
    await itemChecklist?.setAll?.(true);
  }

  async function revertTotalDiscount() {
    if (isReadOnly || itemChecklist?.isLoading || itemChecklist?.isUpdating) return;
    onRevertTotalDiscount();
    await itemChecklist?.setAll?.(false);
  }

  function openInterchangeReport() {
    const url = `/audits/${auditNumber}/interchange-report?nr_seq_conta=${accountNumber}`;
    if (interchangeReportWindow && !interchangeReportWindow.closed) {
      if (interchangeReportWindow.location.href !== new URL(url, window.location.origin).href)
        interchangeReportWindow.location.href = url;
      interchangeReportWindow.focus();
      return;
    }
    interchangeReportWindow = window.open(
      url,
      "interchange-report",
      "popup=yes,width=1200,height=900,resizable=yes,scrollbars=yes",
    );
    interchangeReportWindow?.focus();
  }

  return (
    <>
      <div className="audit-account-actions">
        <div className="account-actions">
          <button type="button" onClick={() => setIsObservationsOpen(true)}>
            Observações
          </button>
          <button type="button" onClick={() => setIsAuthorizationsOpen(true)}>
            Consultar autorização
          </button>
          <button type="button" onClick={() => setIsProtocolOpen(true)}>
            Consultar Protocolos
          </button>
          <button type="button" onClick={() => setIsAttachmentsOpen(true)}>
            Anexos
          </button>
          {beneficiaryType === "interchange" && (
            <button
              type="button"
              title="Relatório de intercâmbio"
              onClick={openInterchangeReport}
              disabled={!accountNumber}
            >
              Relatório de Intercâmbio
            </button>
          )}
          <AuditFinalizeAction
            auditNumber={auditNumber}
            editability={editability}
            onRefresh={onRefresh}
          />
          <button
            type="button"
            className="refresh-button"
            onClick={onRefresh}
            disabled={isRefreshing || isReadOnly}
            title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
          >
            {isReadOnly ? "Atualizar" : isRefreshing ? "Atualizando..." : "Atualizar"}
          </button>
          {isTotalDiscounted ? (
            <button
              type="button"
              className="revert-total-discount"
              onClick={revertTotalDiscount}
              disabled={isReadOnly || itemChecklist?.isLoading || itemChecklist?.isUpdating}
              title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
            >
              Reverter Glosa Total
            </button>
          ) : (
            <button
              type="button"
              className="total-discount"
              onClick={() => {
                if (!isReadOnly) setIsDialogOpen(true);
              }}
              disabled={isReadOnly || itemChecklist?.isLoading || itemChecklist?.isUpdating}
              title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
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
              <b>Justificativa:</b> {totalDiscountDetails.notes}
            </span>
          </section>
        )}
      </div>

      {isDialogOpen && !isReadOnly && (
        <TotalDiscountDialog
          onClose={() => setIsDialogOpen(false)}
          onConfirm={confirmTotalDiscount}
        />
      )}
      {isObservationsOpen && (
        <AuditObservationsDialog
          auditNumber={auditNumber}
          isReadOnly={isReadOnly}
          onClose={() => setIsObservationsOpen(false)}
        />
      )}
      {isAuthorizationsOpen && (
        <AccountAuthorizationsDialog
          auditNumber={auditNumber}
          onClose={() => setIsAuthorizationsOpen(false)}
        />
      )}
      {isProtocolOpen && (
        <AccountProtocolDialog auditNumber={auditNumber} onClose={() => setIsProtocolOpen(false)} />
      )}
      {isAttachmentsOpen && (
        <AccountAttachmentsDialog
          key={auditNumber}
          auditNumber={auditNumber}
          isReadOnly={isReadOnly}
          onClose={() => setIsAttachmentsOpen(false)}
        />
      )}
    </>
  );
}

export default AccountActions;
