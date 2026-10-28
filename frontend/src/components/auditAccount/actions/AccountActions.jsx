import { useState } from "react";
import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";

import TotalDiscountDialog from "./discounts/dialogs/TotalDiscountDialog";
import BulkItemDiscountActions from "./discounts/bulk/BulkItemDiscountActions";
import AuditObservationsDialog from "./observations/AuditObservationsDialog";
import AccountAuthorizationsDialog from "./authorizations/AccountAuthorizationsDialog";
import AuditFinalizeAction from "../../auditDetail/workflow/actions/AuditFinalizeAction";
import "./AccountActions.css";

let interchangeReportWindow = null;
let accountAttachmentsWindow = null;
let accountProtocolsWindow = null;

function AccountActions({
  isTotalDiscounted,
  totalDiscountDetails,
  onApplyTotalDiscount,
  onRevertTotalDiscount,
  selectedBulkItemCount = 0,
  revertibleBulkItemCount = 0,
  onApplySelectedItemDiscount,
  onReleaseSelectedItemDecision,
  onRevertSelectedItemDiscount,
  onClearSelectedBulkItems,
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
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isObservationsOpen, setIsObservationsOpen] = useState(false);
  const [isAuthorizationsOpen, setIsAuthorizationsOpen] = useState(false);
  const [isTotalActionSaving, setIsTotalActionSaving] = useState(false);
  const [totalActionError, setTotalActionError] = useState("");
  const isActionBusy =
    isReadOnly ||
    isBulkItemActionSaving ||
    isTotalActionSaving ||
    itemChecklist?.isLoading ||
    itemChecklist?.isUpdating;

  async function confirmTotalDiscount(details) {
    if (isActionBusy) return;
    setIsTotalActionSaving(true);
    setTotalActionError("");
    try {
      await onApplyTotalDiscount(details);
      onClearSelectedBulkItems?.();
      setIsDialogOpen(false);
    } catch (error) {
      setTotalActionError(error.message || "Não foi possível aplicar a glosa total.");
    } finally {
      setIsTotalActionSaving(false);
    }
  }

  async function revertTotalDiscount() {
    if (isActionBusy) return;
    setIsTotalActionSaving(true);
    setTotalActionError("");
    try {
      await onRevertTotalDiscount();
      onClearSelectedBulkItems?.();
    } catch (error) {
      setTotalActionError(error.message || "Não foi possível reverter a glosa total.");
    } finally {
      setIsTotalActionSaving(false);
    }
  }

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

  function openAccountProtocols() {
    const url = `/audits/${auditNumber}/protocols`;
    if (accountProtocolsWindow && !accountProtocolsWindow.closed) {
      if (accountProtocolsWindow.location.href !== new URL(url, window.location.origin).href)
        accountProtocolsWindow.location.href = url;
      accountProtocolsWindow.focus();
      return;
    }
    accountProtocolsWindow = window.open(
      url,
      "audit-protocols",
      "popup=yes,width=1200,height=900,resizable=yes,scrollbars=yes",
    );
    accountProtocolsWindow?.focus();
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
          <button type="button" onClick={openAccountProtocols}>
            Consultar Protocolos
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
            isTotalDiscounted={isTotalDiscounted}
            itemChecklist={itemChecklist}
            isSaving={isBulkItemActionSaving || isTotalActionSaving}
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
              disabled={isActionBusy}
              title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
            >
              {isTotalActionSaving ? "Revertendo glosa total..." : "Reverter Glosa Total"}
            </button>
          ) : (
            <button
              type="button"
              className="total-discount"
              onClick={() => {
                if (!isActionBusy) {
                  setTotalActionError("");
                  setIsDialogOpen(true);
                }
              }}
              disabled={isActionBusy}
              title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
            >
              {isTotalActionSaving ? "Aplicando glosa total..." : "Glosa Total"}
            </button>
          )}
        </div>

        {totalActionError && !isDialogOpen && (
          <p className="total-discount-error" role="alert">
            {totalActionError}
          </p>
        )}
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
          onClose={() => {
            if (!isTotalActionSaving) setIsDialogOpen(false);
          }}
          onConfirm={confirmTotalDiscount}
          isSaving={isTotalActionSaving}
          submitError={totalActionError}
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
    </>
  );
}

export default AccountActions;
