import { lazy, Suspense, useCallback, useEffect, useState } from "react";

import ImageAttachmentViewer from "../../components/auditAccount/actions/attachments/ImageAttachmentViewer";
import { useTasySessionRenewal } from "../../hooks/useTasySessionRenewal";
import {
  getAttachmentPreviewMediaType,
  isPreviewableAttachment,
} from "../../utils/attachmentTypes";
import {
  getOccurrenceAttachmentContent,
  getOccurrenceAttachmentDownloadUrl,
  getOccurrenceAttachments,
} from "../../services/admin/catalogs/occurrenceAttachmentsService";
import "../../components/auditAccount/occurrences/AuditProtocolItemDialog.css";
import "../../components/auditAccount/occurrences/AuditProtocolAttachmentPreview.css";

const PdfAttachmentViewer = lazy(
  () => import("../../components/auditAccount/actions/attachments/PdfAttachmentViewer"),
);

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
  const [loadError, setLoadError] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [isPreviewUnauthorized, setIsPreviewUnauthorized] = useState(false);

  const selectedAttachment =
    attachments.find((attachment) => attachment.sequence === selectedSequence) ?? null;
  const retrySelectedPreview = useCallback(() => {
    if (!selectedAttachment) return;
    setPreviewError("");
    setIsPreviewUnauthorized(false);
    setIsPreviewLoading(true);
    setPreviewAttempt((attempt) => attempt + 1);
  }, [selectedAttachment]);
  const {
    isSessionRenewing,
    renewTasyAndRetry: renewTasyAndRetryPreview,
    resetSessionRenewalError,
    sessionRenewalError,
  } = useTasySessionRenewal(retrySelectedPreview);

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
    if (!isActive || !selectedAttachment || !isPreviewableAttachment(selectedAttachment)) {
      return undefined;
    }

    let active = true;
    let objectUrl = "";
    getOccurrenceAttachmentContent(occurrenceSequence, selectedAttachment.sequence)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setPreview({
          url: objectUrl,
          mediaType: getAttachmentPreviewMediaType(selectedAttachment, blob.type),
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
    setPreview(null);
    setPreviewError("");
    setIsPreviewUnauthorized(false);
    resetSessionRenewalError();
    setIsPreviewLoading(isPreviewableAttachment(attachment));
    setSelectedSequence(attachment.sequence);
    setPreviewAttempt((attempt) => attempt + 1);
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
        <div className="occurrence-attachments-browser">
          <div className="audit-protocol-item-dialog__layout occurrence-attachments-layout">
            <nav
              className="audit-protocol-item-dialog__attachments"
              aria-label="Anexos da ocorrência"
            >
              <h3>Anexos ({attachments.length})</h3>
              <div className="audit-protocol-item-dialog__attachment-list">
                {attachments.map((attachment) => {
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
                })}
              </div>
            </nav>

            <section className="audit-protocol-item-dialog__preview-panel">
              <div className="audit-protocol-attachment-preview" aria-label="Prévia do anexo">
                <header className="audit-protocol-attachment-preview__header">
                  <h3>
                    {selectedAttachment?.displayName || selectedAttachment?.fileName || "Prévia"}
                  </h3>
                  {selectedAttachment && (
                    <span>Data: {formatAttachedAt(selectedAttachment.attachedAt)}</span>
                  )}
                </header>
                <div className="audit-protocol-attachment-preview__viewer">
                  {!selectedAttachment && (
                    <p>Selecione uma linha para abrir a prévia.</p>
                  )}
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
      )}
    </div>
  );
}

export default OccurrenceAttachmentsTab;
