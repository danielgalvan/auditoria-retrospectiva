import { lazy, Suspense } from "react";

import {
  getAccountAttachmentDownloadUrl,
  getAuditAttachmentDownloadUrl,
} from "../../../../services/attachments/auditAttachmentsService";
import ImageAttachmentViewer from "./ImageAttachmentViewer";
import { formatAttachmentDate, isPreviewable } from "./useAccountAttachments";

const PdfAttachmentViewer = lazy(() => import("./PdfAttachmentViewer"));

function AccountAttachmentsBrowser({
  auditNumber,
  attachmentState,
  fileInputRef,
  isReadOnly,
  isSessionRenewing,
  onRenewSession,
  onSelectFile,
  onRequestDelete,
  sessionRenewalError,
  source,
}) {
  const {
    addError,
    attachments,
    handleAttachmentSelected,
    isAdding,
    isLoading,
    isPreviewLoading,
    isPreviewUnauthorized,
    listError,
    preview,
    previewAttachment,
    previewError,
    selectedAttachment,
    selectedSequence,
  } = attachmentState;
  const isAccountSource = source === "account";
  const downloadUrl = isAccountSource
    ? getAccountAttachmentDownloadUrl
    : getAuditAttachmentDownloadUrl;
  const listLabel = isAccountSource ? "Anexos da conta" : "Anexos da análise";

  return (
    <div className="account-attachments-browser">
      {isLoading && <p className="account-attachments-message">Consultando anexos...</p>}
      {listError && <p className="account-attachments-error">{listError}</p>}
      {!isLoading && !listError && (
        <div className="account-attachments-master-detail">
          <nav className="account-attachments-list" aria-label={listLabel}>
            <header>
              <h3>Anexos ({attachments.length})</h3>
              {!isReadOnly && (
                <>
                  <input
                    ref={fileInputRef}
                    className="account-attachments-file-input"
                    type="file"
                    onChange={handleAttachmentSelected}
                    tabIndex={-1}
                    aria-hidden="true"
                  />
                  <button type="button" onClick={onSelectFile} disabled={isAdding}>
                    {isAdding ? "Adicionando..." : "Adicionar"}
                  </button>
                </>
              )}
            </header>
            {addError && (
              <p role="alert" className="account-attachments-error">
                {addError}
              </p>
            )}
            <div className="account-attachments-list-items">
              {!attachments.length && (
                <p className="account-attachments-message">
                  Nenhum anexo encontrado para{" "}
                  {isAccountSource ? "as contas desta análise" : "esta análise"}.
                </p>
              )}
              {attachments.map((attachment) => (
                <article
                  key={attachment.sequence}
                  className={`account-attachments-list-item${
                    attachment.sequence === selectedSequence ? " is-selected" : ""
                  }`}
                >
                  <button
                    type="button"
                    className="account-attachments-item-select"
                    aria-label={`Selecionar anexo ${attachment.fileName}`}
                    aria-pressed={attachment.sequence === selectedSequence}
                    onClick={() => previewAttachment(attachment)}
                  >
                    <span className="account-attachments-file-info">
                      <strong title={attachment.fileName}>{attachment.fileName}</strong>
                      <small>
                        {formatAttachmentDate(attachment.attachedAt)}
                        {isAccountSource && attachment.accountNumber && (
                          <span> · Conta {attachment.accountNumber}</span>
                        )}
                      </small>
                    </span>
                  </button>
                  <div className="account-attachments-item-actions">
                    {!attachment.hasFile && (
                      <span className="account-attachments-no-file">Sem arquivo no storage</span>
                    )}
                    {!isReadOnly && (
                      <button
                        type="button"
                        className="account-attachments-delete-button"
                        onClick={() => onRequestDelete(attachment)}
                        aria-label={`Excluir anexo ${attachment.fileName}`}
                      >
                        Excluir
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </nav>

          <section className="account-attachments-preview" aria-label="Prévia do anexo">
            <header>
              <h3>{selectedAttachment?.fileName || "Prévia"}</h3>
            </header>
            <div className="account-attachments-preview-content">
              {!selectedAttachment && <p>Selecione um anexo na lista para abrir a prévia.</p>}
              {selectedAttachment && !selectedAttachment.hasFile && (
                <p role="status">Este anexo não possui um arquivo disponível.</p>
              )}
              {isPreviewLoading && <p>Carregando arquivo...</p>}
              {previewError && (
                <div className="account-attachments-preview-error">
                  <p className="account-attachments-error">{previewError}</p>
                  {sessionRenewalError && (
                    <p role="alert" className="account-attachments-error">
                      {sessionRenewalError}
                    </p>
                  )}
                  {isPreviewUnauthorized && (
                    <button
                      type="button"
                      className="account-attachments-session-renewal"
                      disabled={isSessionRenewing}
                      onClick={onRenewSession}
                    >
                      {isSessionRenewing ? "Renovando sessão..." : "Tentar renovar sessão"}
                    </button>
                  )}
                </div>
              )}
              {preview?.mediaType.startsWith("image/") && (
                <ImageAttachmentViewer
                  key={`${selectedAttachment?.sequence}-${preview.url}`}
                  fileUrl={preview.url}
                  fileName={selectedAttachment?.fileName || "anexo"}
                />
              )}
              {preview?.mediaType === "application/pdf" && (
                <Suspense fallback={<p>Preparando visualizador de PDF...</p>}>
                  <PdfAttachmentViewer
                    key={selectedAttachment?.sequence}
                    fileUrl={preview.url}
                    fileName={selectedAttachment?.fileName || "anexo.pdf"}
                  />
                </Suspense>
              )}
              {selectedAttachment?.hasFile && !isPreviewable(selectedAttachment) && (
                <div className="account-attachments-download-card">
                  <strong>Prévia indisponível para este formato</strong>
                  <p>Baixe o anexo para abrir o arquivo no seu dispositivo.</p>
                  <a
                    className="account-attachments-download-link"
                    href={downloadUrl(auditNumber, selectedAttachment.sequence)}
                    download={selectedAttachment.fileName}
                    aria-label={`Baixar ${selectedAttachment.fileName}`}
                  >
                    Baixar arquivo
                  </a>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default AccountAttachmentsBrowser;
