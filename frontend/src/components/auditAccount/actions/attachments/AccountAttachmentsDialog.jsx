import { useRef, useState } from "react";

import AppDialog from "../../../dialog/AppDialog";
import { renewTasySession } from "../../../../services/auth/authService";
import AccountAttachmentsBrowser from "./AccountAttachmentsBrowser";
import { useAccountAttachments } from "./useAccountAttachments";
import "./AccountAttachmentsDialog.css";

const ATTACHMENT_TABS = ["analysis", "account"];

function AccountAttachmentsDialog({
  auditNumber,
  isReadOnly = false,
  onClose,
  standalone = false,
}) {
  const fileInputRef = useRef(null);
  const [activeTab, setActiveTab] = useState("analysis");
  const [isSessionRenewing, setIsSessionRenewing] = useState(false);
  const [sessionRenewalError, setSessionRenewalError] = useState("");
  const analysisAttachments = useAccountAttachments(
    auditNumber,
    isReadOnly,
    "analysis",
    activeTab === "analysis",
  );
  const accountAttachments = useAccountAttachments(
    auditNumber,
    true,
    "account",
    activeTab === "account",
  );
  const activeAttachments = activeTab === "account" ? accountAttachments : analysisAttachments;

  async function renewTasyAndRetryPreview() {
    setIsSessionRenewing(true);
    setSessionRenewalError("");
    try {
      await renewTasySession();
      if (activeAttachments.selectedAttachment) {
        activeAttachments.previewAttachment(activeAttachments.selectedAttachment);
      }
    } catch (error) {
      setSessionRenewalError(error.message);
    } finally {
      setIsSessionRenewing(false);
    }
  }

  function handleTabKeyDown(event) {
    const currentIndex = ATTACHMENT_TABS.indexOf(event.currentTarget.dataset.tab);
    let nextIndex;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % ATTACHMENT_TABS.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + ATTACHMENT_TABS.length) % ATTACHMENT_TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = ATTACHMENT_TABS.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const nextTab = ATTACHMENT_TABS[nextIndex];
    setActiveTab(nextTab);
    document.getElementById(`account-attachments-${nextTab}-tab`)?.focus();
  }

  function requestDelete(attachment) {
    analysisAttachments.setDeleteError("");
    analysisAttachments.setAttachmentToDelete(attachment);
  }

  return (
    <>
      <AppDialog
        title={`Anexos da análise nº ${auditNumber}`}
        className={`audit-observations-dialog account-attachments-dialog${standalone ? " account-attachments-standalone-dialog" : ""}`}
        backdropClassName={standalone ? "account-attachments-standalone-backdrop" : ""}
        onClose={onClose}
        closeLabel="Fechar anexos"
        footer={
          <button type="button" onClick={onClose}>
            Fechar
          </button>
        }
      >
        <div className={standalone ? "account-attachments-window-content" : undefined}>
          {standalone && (
            <nav
              className="account-attachments-tabs"
              role="tablist"
              aria-label="Categorias de anexos"
            >
              <button
                id="account-attachments-analysis-tab"
                type="button"
                role="tab"
                data-tab="analysis"
                aria-selected={activeTab === "analysis"}
                aria-controls="account-attachments-analysis-panel"
                tabIndex={activeTab === "analysis" ? 0 : -1}
                className={activeTab === "analysis" ? "is-active" : ""}
                onClick={() => setActiveTab("analysis")}
                onKeyDown={handleTabKeyDown}
              >
                Anexos da análise
              </button>
              <button
                id="account-attachments-account-tab"
                type="button"
                role="tab"
                data-tab="account"
                aria-selected={activeTab === "account"}
                aria-controls="account-attachments-account-panel"
                tabIndex={activeTab === "account" ? 0 : -1}
                className={activeTab === "account" ? "is-active" : ""}
                onClick={() => setActiveTab("account")}
                onKeyDown={handleTabKeyDown}
              >
                Anexos da conta
              </button>
            </nav>
          )}
          <section
            className="account-attachments-tab-panel"
            id={standalone ? "account-attachments-analysis-panel" : undefined}
            role={standalone ? "tabpanel" : undefined}
            aria-labelledby={standalone ? "account-attachments-analysis-tab" : undefined}
            hidden={standalone && activeTab !== "analysis"}
          >
            <AccountAttachmentsBrowser
              auditNumber={auditNumber}
              attachmentState={analysisAttachments}
              fileInputRef={fileInputRef}
              isReadOnly={isReadOnly}
              isSessionRenewing={isSessionRenewing}
              onRenewSession={renewTasyAndRetryPreview}
              onSelectFile={() => fileInputRef.current?.click()}
              onRequestDelete={requestDelete}
              sessionRenewalError={sessionRenewalError}
              source="analysis"
            />
          </section>
          {standalone && (
            <section
              className="account-attachments-tab-panel"
              id="account-attachments-account-panel"
              role="tabpanel"
              aria-labelledby="account-attachments-account-tab"
              hidden={activeTab !== "account"}
            >
              <AccountAttachmentsBrowser
                auditNumber={auditNumber}
                attachmentState={accountAttachments}
                isReadOnly
                isSessionRenewing={isSessionRenewing}
                onRenewSession={renewTasyAndRetryPreview}
                onRequestDelete={requestDelete}
                sessionRenewalError={sessionRenewalError}
                source="account"
              />
            </section>
          )}
        </div>
      </AppDialog>
      {analysisAttachments.attachmentToDelete && (
        <AppDialog
          title="Excluir anexo"
          footer={
            <>
              <button
                type="button"
                disabled={analysisAttachments.isDeleting}
                onClick={() => analysisAttachments.setAttachmentToDelete(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="account-attachments-confirm-delete"
                disabled={analysisAttachments.isDeleting}
                onClick={analysisAttachments.confirmDeleteAttachment}
              >
                {analysisAttachments.isDeleting ? "Excluindo..." : "Excluir"}
              </button>
            </>
          }
        >
          <p>Deseja excluir o registro?</p>
          {analysisAttachments.deleteError && (
            <p role="alert" className="account-attachments-error">
              {analysisAttachments.deleteError}
            </p>
          )}
        </AppDialog>
      )}
    </>
  );
}

export default AccountAttachmentsDialog;
