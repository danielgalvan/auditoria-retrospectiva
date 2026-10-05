import { lazy, Suspense, useEffect, useState } from "react";

import AppDialog from "../../dialog/AppDialog";
import {
  getAuditAttachmentContent,
  getAuditAttachmentDownloadUrl,
  getAuditAttachments,
} from "../../../services/auditAttachmentsService";
import "./AccountAttachmentsDialog.css";

const PdfAttachmentViewer = lazy(() => import("./PdfAttachmentViewer"));
const previewableExtensions = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".pdf"]);

function isPreviewable(attachment) {
  const extension = attachment.fileName.match(/\.[^.]+$/)?.[0]?.toLowerCase();
  return previewableExtensions.has(extension);
}

function isPdf(attachment) {
  return attachment?.fileName.toLowerCase().endsWith(".pdf");
}

function AccountAttachmentsDialog({ auditNumber, onClose }) {
  const [attachments, setAttachments] = useState([]);
  const [selectedSequence, setSelectedSequence] = useState(null);
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const [preview, setPreview] = useState(null);
  const [imageZoom, setImageZoom] = useState(100);
  const [imageRotation, setImageRotation] = useState(0);
  const [listError, setListError] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);

  useEffect(() => {
    let active = true;
    getAuditAttachments(auditNumber)
      .then((result) => {
        if (!active) return;
        setAttachments(result);
        setSelectedSequence(null);
      })
      .catch((error) => {
        if (active) setListError(error.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [auditNumber]);

  const selectedAttachment =
    attachments.find((attachment) => attachment.sequence === selectedSequence) ?? null;

  useEffect(() => {
    if (!selectedAttachment) return undefined;

    let active = true;
    let objectUrl = "";

    getAuditAttachmentContent(auditNumber, selectedAttachment.sequence)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setPreview({
          url: objectUrl,
          mediaType: isPdf(selectedAttachment) ? "application/pdf" : blob.type,
        });
        setImageZoom(100);
        setImageRotation(0);
      })
      .catch((error) => {
        if (active) setPreviewError(error.message);
      })
      .finally(() => {
        if (active) setIsPreviewLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [auditNumber, selectedAttachment, previewAttempt]);

  function previewAttachment(attachment) {
    setPreview(null);
    setPreviewError("");
    setIsPreviewLoading(true);
    setSelectedSequence(attachment.sequence);
    setPreviewAttempt((attempt) => attempt + 1);
  }

  function changeImageZoom(delta) {
    setImageZoom((zoom) => Math.min(400, Math.max(25, zoom + delta)));
  }

  function rotateImage() {
    setImageRotation((rotation) => (rotation + 90) % 360);
  }

  function fitImageToScreen() {
    setImageZoom(100);
    setImageRotation(0);
  }

  return (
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
        {!isLoading && !listError && !attachments.length && (
          <p className="account-attachments-message">
            Nenhum anexo encontrado para esta análise.
          </p>
        )}
        {!isLoading && !listError && attachments.length > 0 && (
          <div className="account-attachments-master-detail">
            <nav className="account-attachments-list" aria-label="Anexos da análise">
              <h3>Anexos ({attachments.length})</h3>
              <div className="account-attachments-list-items">
                {attachments.map((attachment) => (
                  <article
                    key={attachment.sequence}
                    className={`account-attachments-list-item${
                      attachment.sequence === selectedSequence ? " is-selected" : ""
                    }`}
                  >
                    <div className="account-attachments-file-info">
                      <strong title={attachment.fileName}>{attachment.fileName}</strong>
                      <small>
                        {attachment.attachedAt || "Data não informada"} · sequência{" "}
                        {attachment.sequence}
                      </small>
                    </div>
                    {isPreviewable(attachment) ? (
                      <button
                        type="button"
                        onClick={() => previewAttachment(attachment)}
                        aria-label={`Visualizar ${attachment.fileName}`}
                      >
                        Visualizar
                      </button>
                    ) : (
                      <a
                        className="account-attachments-download-link"
                        href={getAuditAttachmentDownloadUrl(
                          auditNumber,
                          attachment.sequence,
                        )}
                        download={attachment.fileName}
                        aria-label={`Baixar ${attachment.fileName}`}
                      >
                        Baixar
                      </a>
                    )}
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
                  <div className="account-attachment-image-viewer">
                    <div
                      className="account-attachment-viewer-toolbar"
                      role="toolbar"
                      aria-label="Controles da imagem"
                    >
                      <strong title={selectedAttachment?.fileName}>
                        {selectedAttachment?.fileName}
                      </strong>
                      <span className="account-attachment-viewer-page-count">1 / 1</span>
                      <div className="account-attachment-viewer-zoom">
                        <button
                          type="button"
                          aria-label="Diminuir zoom da imagem"
                          onClick={() => changeImageZoom(-25)}
                          disabled={imageZoom <= 25}
                        >
                          −
                        </button>
                        <output aria-live="polite">{imageZoom}%</output>
                        <button
                          type="button"
                          aria-label="Aumentar zoom da imagem"
                          onClick={() => changeImageZoom(25)}
                          disabled={imageZoom >= 400}
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        aria-label="Girar imagem 90 graus"
                        title="Girar imagem"
                        onClick={rotateImage}
                      >
                        ↻
                      </button>
                      <button
                        type="button"
                        aria-label="Ajustar imagem à tela"
                        title="Ajustar à tela"
                        onClick={fitImageToScreen}
                      >
                        ⤢
                      </button>
                      <a
                        className="account-attachment-viewer-download"
                        href={preview.url}
                        download={selectedAttachment?.fileName || "anexo"}
                        aria-label={`Baixar ${selectedAttachment?.fileName || "imagem"}`}
                        title="Baixar imagem"
                      >
                        ↓
                      </a>
                    </div>
                    <div className="account-attachment-image-stage">
                      <img
                        src={preview.url}
                        alt={selectedAttachment?.fileName || "Anexo"}
                        style={{
                          transform: `scale(${imageZoom / 100}) rotate(${imageRotation}deg)`,
                        }}
                      />
                    </div>
                  </div>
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
  );
}

export default AccountAttachmentsDialog;
