import { lazy, Suspense } from "react";

import ImageAttachmentViewer from "../../components/auditAccount/actions/attachments/ImageAttachmentViewer";
import { getOccurrenceAttachmentDownloadUrl } from "../../services/admin/catalogs/occurrenceAttachmentsService";
import { isPreviewableAttachment } from "../../utils/attachmentTypes";
import { formatAttachedAt } from "./occurrenceAttachmentUtils";

const PdfAttachmentViewer = lazy(
  () => import("../../components/auditAccount/actions/attachments/PdfAttachmentViewer"),
);

function OccurrenceAttachmentsBrowser({
  occurrenceSequence,
  attachments,
  selectedSequence,
  selectedAttachment,
  previewAttachment,
  openEditEditor,
  onDelete,
  preview,
  isPreviewLoading,
  previewError,
  sessionRenewalError,
  isPreviewUnauthorized,
  isSessionRenewing,
  renewTasyAndRetryPreview,
}) {
  return (
    <div className="occurrence-attachments-browser">
      <div className="audit-protocol-item-dialog__layout occurrence-attachments-layout">
        <nav className="audit-protocol-item-dialog__attachments" aria-label="Anexos da ocorrência">
          <h3>Anexos ({attachments.length})</h3>
          <div className="audit-protocol-item-dialog__attachment-list">
            {attachments.length === 0 ? (
              <p className="occurrences-catalog-empty">
                Nenhum anexo cadastrado para esta ocorrência.
              </p>
            ) : (
              attachments.map((attachment) => {
                const displayName = attachment.displayName || attachment.fileName;
                return (
                  <button
                    type="button"
                    key={attachment.sequence}
                    className={attachment.sequence === selectedSequence ? "is-selected" : ""}
                    aria-pressed={attachment.sequence === selectedSequence}
                    onClick={() => previewAttachment(attachment)}
                  >
                    <span
                      className="audit-protocol-item-dialog__attachment-name"
                      title={displayName}
                    >
                      {displayName}
                    </span>
                    <span>{formatAttachedAt(attachment.attachedAt)}</span>
                    {attachment.hasFile === false && <small>Arquivo indisponível</small>}
                  </button>
                );
              })
            )}
          </div>
        </nav>

        <section className="audit-protocol-item-dialog__preview-panel">
          <div className="audit-protocol-attachment-preview" aria-label="Prévia do anexo">
            <header className="audit-protocol-attachment-preview__header">
              <h3>{selectedAttachment?.displayName || selectedAttachment?.fileName || "Prévia"}</h3>
              {selectedAttachment && (
                <span>Data: {formatAttachedAt(selectedAttachment.attachedAt)}</span>
              )}
              {selectedAttachment && (
                <div className="occurrence-attachment-preview-actions">
                  <button
                    type="button"
                    className="occurrence-attachment-action"
                    onClick={() => openEditEditor(selectedAttachment)}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="occurrence-attachment-action occurrence-attachment-action--danger"
                    onClick={onDelete}
                  >
                    Excluir
                  </button>
                </div>
              )}
            </header>
            <div className="audit-protocol-attachment-preview__viewer">
              {!selectedAttachment && <p>Selecione uma linha para abrir a prévia.</p>}
              {selectedAttachment?.hasFile === false && (
                <p>Este anexo não possui arquivo disponível no storage.</p>
              )}
              {selectedAttachment?.hasFile !== false &&
                selectedAttachment &&
                !isPreviewableAttachment(selectedAttachment) && (
                  <div className="audit-protocol-attachment-preview__download-card">
                    <div
                      className="audit-protocol-attachment-preview__file-icon"
                      aria-hidden="true"
                    >
                      <svg viewBox="0 0 32 32" fill="none">
                        <path d="M8 3.5h10l7 7v18H8z" />
                        <path d="M18 3.5v7h7M16 15v9m-4-4 4 4 4-4" />
                      </svg>
                    </div>
                    <strong>Prévia indisponível para este formato</strong>
                    <p>Baixe o anexo para abrir o arquivo no seu dispositivo.</p>
                    <a
                      className="audit-protocol-attachment-preview__download"
                      href={getOccurrenceAttachmentDownloadUrl(
                        occurrenceSequence,
                        selectedAttachment.sequence,
                      )}
                      download={selectedAttachment.fileName}
                    >
                      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                        <path d="M10 2.5v9m-3.5-3.5L10 11.5l3.5-3.5M4 13v3.5h12V13" />
                      </svg>
                      Baixar anexo
                    </a>
                  </div>
                )}
              {isPreviewLoading && <p role="status">Carregando arquivo...</p>}
              {previewError && (
                <div>
                  <p className="audit-protocol-attachment-preview__error" role="alert">
                    {previewError}
                  </p>
                  {sessionRenewalError && (
                    <p role="alert" className="audit-protocol-attachment-preview__error">
                      {sessionRenewalError}
                    </p>
                  )}
                  {isPreviewUnauthorized && (
                    <button
                      type="button"
                      className="audit-protocol-attachment-preview__renew-session"
                      disabled={isSessionRenewing}
                      onClick={renewTasyAndRetryPreview}
                    >
                      {isSessionRenewing ? "Renovando sessão..." : "Tentar renovar sessão"}
                    </button>
                  )}
                </div>
              )}
              {preview?.mediaType.startsWith("image/") && (
                <ImageAttachmentViewer
                  key={`${selectedAttachment.sequence}-${preview.url}`}
                  fileUrl={preview.url}
                  fileName={selectedAttachment.fileName}
                />
              )}
              {preview?.mediaType === "application/pdf" && (
                <Suspense fallback={<p>Preparando visualizador de PDF...</p>}>
                  <PdfAttachmentViewer
                    key={selectedAttachment.sequence}
                    fileUrl={preview.url}
                    fileName={selectedAttachment.fileName}
                  />
                </Suspense>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default OccurrenceAttachmentsBrowser;
