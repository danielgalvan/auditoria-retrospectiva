import { useState } from "react";
import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";

import BulkItemDiscountActions from "./discounts/bulk/BulkItemDiscountActions";
import AuditObservationsDialog from "./observations/AuditObservationsDialog";
import AccountAuthorizationsDialog from "./authorizations/AccountAuthorizationsDialog";
import AuditFinalizeAction from "../../auditDetail/workflow/actions/AuditFinalizeAction";
import "./AccountActions.css";

let interchangeReportWindow = null;
let accountAttachmentsWindow = null;

function AccountActions({
  selectedBulkItemCount = 0,
  revertibleBulkItemCount = 0,
  onApplySelectedItemDiscount,
  onReleaseSelectedItemDecision,
  onRevertSelectedItemDiscount,
  auditNumber,
  beneficiaryType,
  isRefreshing,
  onRefresh,
  editability = {},
  onFinalized,
  isReadOnly = false,
  itemChecklist,
  isBulkItemActionSaving = false,
}) {
  const [isObservationsOpen, setIsObservationsOpen] = useState(false);
  const [isAuthorizationsOpen, setIsAuthorizationsOpen] = useState(false);
  function openInterchangeReport() {
    const url = `/audits/${auditNumber}/interchange-report`;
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
          <button type="button" onClick={openAccountAttachments}>
            Anexos
          </button>
          {beneficiaryType === "interchange" && (
            <button type="button" title="Relatório de intercâmbio" onClick={openInterchangeReport}>
              Relatório de Intercâmbio
            </button>
          )}
          <AuditFinalizeAction
            auditNumber={auditNumber}
            editability={{ ...editability, isReadOnly }}
            onRefresh={onRefresh}
            onFinalized={onFinalized}
          />
          <BulkItemDiscountActions
            itemCount={selectedBulkItemCount}
            revertibleItemCount={revertibleBulkItemCount}
            onApplyDiscount={onApplySelectedItemDiscount}
            onApplyRelease={onReleaseSelectedItemDecision}
            onRevertDiscount={onRevertSelectedItemDiscount}
            isReadOnly={isReadOnly}
            itemChecklist={itemChecklist}
            isSaving={isBulkItemActionSaving}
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
        </div>
      </div>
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
    </>
  );
}

export default AccountActions;
