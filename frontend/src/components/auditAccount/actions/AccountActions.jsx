import { useState } from "react";
import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";

import TotalDiscountDialog from "./discounts/dialogs/TotalDiscountDialog";
import BulkItemDiscountActions from "./discounts/bulk/BulkItemDiscountActions";
import AuditObservationsDialog from "./observations/AuditObservationsDialog";
import AccountAuthorizationsDialog from "./authorizations/AccountAuthorizationsDialog";
import AccountProtocolDialog from "./protocol/AccountProtocolDialog";
import AuditFinalizeAction from "../../auditDetail/workflow/actions/AuditFinalizeAction";
import "./AccountActions.css";

let interchangeReportWindow = null;
let accountAttachmentsWindow = null;

function AccountActions({
  isTotalDiscounted,
  totalDiscountDetails,
  onApplyTotalDiscount,
  onRevertTotalDiscount,
  selectedBulkItemCount = 0,
  revertibleBulkItemCount = 0,
  onApplySelectedItemDiscount,
  onRevertSelectedItemDiscount,
  onClearSelectedBulkItems,
  auditNumber,
  accountNumber,
  beneficiaryType,
  isRefreshing,
  onRefresh,
  editability = {},
  onFinalized,
  isReadOnly = false,
  itemChecklist,
}) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isObservationsOpen, setIsObservationsOpen] = useState(false);
  const [isAuthorizationsOpen, setIsAuthorizationsOpen] = useState(false);
  const [isProtocolOpen, setIsProtocolOpen] = useState(false);

  async function confirmTotalDiscount(details) {
    if (isReadOnly || itemChecklist?.isLoading || itemChecklist?.isUpdating) return;
    setIsDialogOpen(false);
    onApplyTotalDiscount(details);
    onClearSelectedBulkItems?.();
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

  function openAccountAttachments() {
    const readOnlyQuery = isReadOnly ? "?read_only=true" : "";
    const url = `/audits/${auditNumber}/attachments${readOnlyQuery}`;
    if (accountAttachmentsWindow && !accountAttachmentsWindow.closed) {
      if (accountAttachmentsWindow.location.href !== new URL(url, window.location.origin).href)
        accountAttachmentsWindow.location.href = url;
      accountAttachmentsWindow.focus();
      return;
    }
    accountAttachmentsWindow = window.open(
      url,
      "audit-attachments",
      "popup=yes,width=1200,height=900,resizable=yes,scrollbars=yes",
    );
    accountAttachmentsWindow?.focus();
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
          <button type="button" onClick={openAccountAttachments}>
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
            onFinalized={onFinalized}
          />
          <BulkItemDiscountActions
            itemCount={selectedBulkItemCount}
            revertibleItemCount={revertibleBulkItemCount}
            onApplyDiscount={onApplySelectedItemDiscount}
            onRevertDiscount={onRevertSelectedItemDiscount}
            isReadOnly={isReadOnly}
            isTotalDiscounted={isTotalDiscounted}
            itemChecklist={itemChecklist}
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
            {totalDiscountDetails.tissReasonDescription && (
              <span>
                <b>Motivo TISS:</b> {totalDiscountDetails.tissReasonCode} —{" "}
                {totalDiscountDetails.tissReasonDescription}
              </span>
            )}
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
    </>
  );
}

export default AccountActions;
