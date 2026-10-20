import { lazy, Suspense, useCallback, useEffect, useState } from "react";

import ImageAttachmentViewer from "../../components/auditAccount/actions/attachments/ImageAttachmentViewer";
import { renewTasySession } from "../../services/auth/authService";
import {
  getOccurrenceAttachmentContent,
  getOccurrenceAttachmentDownloadUrl,
  getOccurrenceAttachments,
} from "../../services/admin/catalogs/occurrenceAttachmentsService";
import "../../components/auditAccount/actions/attachments/AccountAttachmentsDialog.css";

const PdfAttachmentViewer = lazy(
  () => import("../../components/auditAccount/actions/attachments/PdfAttachmentViewer"),
);

const PREVIEWABLE_MEDIA_TYPES = new Set([
  "application/pdf",
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function isPreviewable(attachment) {
  if (attachment.hasFile === false) return false;

  const mediaType = attachment.mediaType?.toLowerCase();
  if (PREVIEWABLE_MEDIA_TYPES.has(mediaType)) return true;

  const extension = attachment.fileName.match(/\.[^.]+$/)?.[0]?.toLowerCase();
  return [".pdf", ".gif", ".jpg", ".jpeg", ".png", ".webp"].includes(extension);
}

function isPdf(attachment) {
  return (
    attachment.mediaType?.toLowerCase() === "application/pdf" ||
    attachment.fileName.toLowerCase().endsWith(".pdf")
  );
}

function formatAttachedAt(value) {
  if (!value) return "Data não informada";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("pt-BR").format(date);
}

function OccurrenceAttachmentsTab({ occurrenceSequence, isActive }) {
  const [attachments, setAttachments] = useState([]);
  const [selectedSequence, setSelectedSequence] = useState(null);
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isSessionRenewing, setIsSessionRenewing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [isPreviewUnauthorized, setIsPreviewUnauthorized] = useState(false);
  const [sessionRenewalError, setSessionRenewalError] = useState("");

  const selectedAttachment =
    attachments.find((attachment) => attachment.sequence === selectedSequence) ?? null;

  const loadAttachments = useCallback(
    async (isCurrent = () => true) => {
      if (isCurrent()) setLoading(true);
      setLoadError("");
      try {
        const result = await getOccurrenceAttachments(occurrenceSequence);
        if (isCurrent()) setAttachments(result);
      } catch (error) {
        if (isCurrent()) setLoadError(error.message || "Não foi possível consultar os anexos.");
      } finally {
        if (isCurrent()) setLoading(false);
      }
    },
    [occurrenceSequence],
  );

  useEffect(() => {
    if (!isActive) return undefined;

    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadAttachments(() => active);
    });
    return () => {
      active = false;
    };
  }, [isActive, loadAttachments]);

  useEffect(() => {
    if (!isActive || !selectedAttachment) return undefined;

    let active = true;
    let objectUrl = "";
    getOccurrenceAttachmentContent(occurrenceSequence, selectedAttachment.sequence)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setPreview({
          url: objectUrl,
          mediaType: isPdf(selectedAttachment)
            ? "application/pdf"
            : blob.type || selectedAttachment.mediaType,
        });
      })
      .catch((error) => {
        if (!active) return;
        setPreviewError(error.message || "Não foi possível visualizar o anexo.");
        setIsPreviewUnauthorized(
          error.status === 401 &&
            (/Tasy/i.test(error.message) || /login novamente para .*o anexo/i.test(error.message)),
        );
      })
      .finally(() => {
        if (active) setIsPreviewLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [isActive, occurrenceSequence, previewAttempt, selectedAttachment]);

  function previewAttachment(attachment) {
    if (!isPreviewable(attachment)) return;
    setPreview(null);
    setPreviewError("");
    setIsPreviewUnauthorized(false);
    setSessionRenewalError("");
    setIsPreviewLoading(true);
    setSelectedSequence(attachment.sequence);
    setPreviewAttempt((attempt) => attempt + 1);
  }

  async function renewTasyAndRetryPreview() {
    setIsSessionRenewing(true);
    setSessionRenewalError("");
    try {
      await renewTasySession();
      if (selectedAttachment) {
        setPreviewError("");
        setIsPreviewUnauthorized(false);
        setIsPreviewLoading(true);
        setPreviewAttempt((attempt) => attempt + 1);
      }
    } catch (error) {
      setSessionRenewalError(error.message);
    } finally {
      setIsSessionRenewing(false);
    }
  }

  return (
    <div className="occurrence-rules-panel occurrence-attachments-panel">
      <header className="occurrence-rules-header">
        <div className="occurrence-filter-item-heading">
          <h3>Anexos</h3>
          {!loading && !loadError && (
            <span className="occurrence-rules-count">{attachments.length}</span>
          )}
        </div>
      </header>

      {loading ? (
        <p className="occurrences-catalog-empty" role="status">
          Carregando anexos...
        </p>
      ) : loadError ? (
        <div className="occurrences-catalog-message is-error" role="alert">
          <span>{loadError}</span>
          <button type="button" onClick={() => void loadAttachments()}>
            Tentar novamente
          </button>
        </div>
      ) : attachments.length === 0 ? (
        <p className="occurrences-catalog-empty">Nenhum anexo cadastrado para esta ocorrência.</p>
      ) : (
        <div className="account-attachments-browser occurrence-attachments-browser">
          <div className="account-attachments-master-detail">
            <nav className="account-attachments-list" aria-label="Anexos da ocorrência">
              <header>
                <h3>Anexos ({attachments.length})</h3>
              </header>
              <div className="account-attachments-list-items">
                {attachments.map((attachment) => {
                  const displayName = attachment.displayName || attachment.fileName;
                  return (
                    <article
                      key={attachment.sequence}
                      className={`account-attachments-list-item${
                        attachment.sequence === selectedSequence ? " is-selected" : ""
                      }`}
                    >
                      <div className="account-attachments-file-info">
                        <strong title={displayName}>{displayName}</strong>
                        <small>{formatAttachedAt(attachment.attachedAt)}</small>
                      </div>
                      <div className="account-attachments-item-actions">
                        {isPreviewable(attachment) && (
                          <button
                            type="button"
                            onClick={() => previewAttachment(attachment)}
                            aria-label={`Visualizar ${displayName}`}
                          >
                            Visualizar
                          </button>
                        )}
                        {attachment.hasFile === false ? (
                          <span className="account-attachments-no-file">
                            Sem arquivo no storage
                          </span>
                        ) : (
                          <a
                            className="account-attachments-download-link"
                            href={getOccurrenceAttachmentDownloadUrl(
                              occurrenceSequence,
                              attachment.sequence,
                            )}
                            download={attachment.fileName}
                            aria-label={`Baixar ${displayName}`}
                          >
                            Baixar
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </nav>

            <section className="account-attachments-preview" aria-label="Prévia do anexo">
              <header>
                <h3>
                  {selectedAttachment?.displayName || selectedAttachment?.fileName || "Prévia"}
                </h3>
              </header>
              <div className="account-attachments-preview-content">
                {!selectedAttachment && (
                  <p>Selecione “Visualizar” em um PDF ou imagem para abrir a prévia.</p>
                )}
                {isPreviewLoading && <p role="status">Carregando arquivo...</p>}
                {previewError && (
                  <div className="account-attachments-preview-error">
                    <p className="account-attachments-error" role="alert">
                      {previewError}
                    </p>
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
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

export default OccurrenceAttachmentsTab;
