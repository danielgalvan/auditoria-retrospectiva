import { lazy, Suspense, useRef } from "react";

import AppDialog from "../../dialog/AppDialog";
import { getAuditAttachmentDownloadUrl } from "../../../services/auditAttachmentsService";
import ImageAttachmentViewer from "./ImageAttachmentViewer";
import {
  formatAttachmentDate,
  isPreviewable,
  useAccountAttachments,
} from "./useAccountAttachments";
import "./AccountAttachmentsDialog.css";

const PdfAttachmentViewer = lazy(() => import("./PdfAttachmentViewer"));

function AccountAttachmentsDialog({ auditNumber, isReadOnly = false, onClose }) {
  const fileInputRef = useRef(null);
  const {
    addError,
    attachmentToDelete,
    attachments,
    confirmDeleteAttachment,
    deleteError,
    handleAttachmentSelected,
    isAdding,
    isDeleting,
    isLoading,
    isPreviewLoading,
    listError,
    preview,
    previewAttachment,
    previewError,
    selectedAttachment,
    selectedSequence,
    setAttachmentToDelete,
    setDeleteError,
  } = useAccountAttachments(auditNumber, isReadOnly);

  return (
    <>
      <AppDialog
        title={`Anexos da análise nº ${auditNumber}`}
        className="audit-observations-dialog account-attachments-dialog"
        onClose={onClose}
        closeLabel="Fechar anexos"
        footer={
          <button type="button" onClick={onClose}>
            Fechar
          </button>
        }
      >
        <div className="account-attachments-browser">
          {isLoading && <p className="account-attachments-message">Consultando anexos...</p>}
          {listError && <p className="account-attachments-error">{listError}</p>}
          {!isLoading && !listError && (
            <div className="account-attachments-master-detail">
              <nav className="account-attachments-list" aria-label="Anexos da análise">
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
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isAdding}
                      >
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
                      Nenhum anexo encontrado para esta análise.
                    </p>
                  )}
                  {attachments.map((attachment) => (
                    <article
                      key={attachment.sequence}
                      className={`account-attachments-list-item${
                        attachment.sequence === selectedSequence ? " is-selected" : ""
                      }`}
                    >
                      <div className="account-attachments-file-info">
                        <strong title={attachment.fileName}>{attachment.fileName}</strong>
                        <small>{formatAttachmentDate(attachment.attachedAt)}</small>
                      </div>
                      <div className="account-attachments-item-actions">
                        {attachment.hasFile && isPreviewable(attachment) ? (
                          <button
                            type="button"
                            onClick={() => previewAttachment(attachment)}
                            aria-label={`Visualizar ${attachment.fileName}`}
                          >
                            Visualizar
                          </button>
                        ) : attachment.hasFile ? (
                          <a
                            className="account-attachments-download-link"
                            href={getAuditAttachmentDownloadUrl(auditNumber, attachment.sequence)}
                            download={attachment.fileName}
                            aria-label={`Baixar ${attachment.fileName}`}
                          >
                            Baixar
                          </a>
                        ) : (
                          <span className="account-attachments-no-file">
                            Sem arquivo no storage
                          </span>
                        )}
                        {!isReadOnly && (
                          <button
                            type="button"
                            className="account-attachments-delete-button"
                            onClick={() => {
                              setDeleteError("");
                              setAttachmentToDelete(attachment);
                            }}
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
                  {!selectedAttachment && (
                    <p>Selecione “Visualizar” em um anexo para abrir a prévia.</p>
                  )}
                  {isPreviewLoading && <p>Carregando arquivo...</p>}
                  {previewError && <p className="account-attachments-error">{previewError}</p>}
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
                </div>
              </section>
            </div>
          )}
        </div>
      </AppDialog>
      {attachmentToDelete && (
        <AppDialog
          title="Excluir anexo"
          footer={
            <>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setAttachmentToDelete(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="account-attachments-confirm-delete"
                disabled={isDeleting}
                onClick={confirmDeleteAttachment}
              >
                {isDeleting ? "Excluindo..." : "Excluir"}
              </button>
            </>
          }
        >
          <p>Deseja excluir o registro?</p>
          {deleteError && (
            <p role="alert" className="account-attachments-error">
              {deleteError}
            </p>
          )}
        </AppDialog>
      )}
    </>
  );
}

export default AccountAttachmentsDialog;
