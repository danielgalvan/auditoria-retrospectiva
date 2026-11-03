import { lazy, Suspense, useCallback, useEffect, useState } from "react";

import ImageAttachmentViewer from "../actions/attachments/ImageAttachmentViewer";
import {
  downloadOccurrenceProtocolAttachment,
  getOccurrenceProtocolAttachmentContent,
} from "../../../services/audit/occurrenceProtocolsService";
import { useTasySessionRenewal } from "../../../hooks/useTasySessionRenewal";
import {
  getAttachmentPreviewMediaType,
  isPreviewableAttachment,
} from "../../../utils/attachmentTypes";
import { toOccurrenceDay } from "../../../utils/occurrenceProtocols";
import "./AuditProtocolAttachmentPreview.css";

const PdfAttachmentViewer = lazy(() => import("../actions/attachments/PdfAttachmentViewer"));

function formatAttachmentDate(value) {
  const day = toOccurrenceDay(value);
  if (!day) return "Data não informada";
  const [year, month, date] = day.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR").format(new Date(year, month - 1, date));
}

function AuditProtocolAttachmentPreview({ occurrenceSequence, attachment }) {
  const [previewState, setPreviewState] = useState(null);
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const [downloadError, setDownloadError] = useState("");
  const [isDownloadUnauthorized, setIsDownloadUnauthorized] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const canPreview = isPreviewableAttachment(attachment);
  const previewKey = `${occurrenceSequence}:${attachment.sequence}`;
  const currentPreview = previewState?.key === previewKey ? previewState : null;
  const preview = currentPreview?.status === "loaded" ? currentPreview : null;
  const previewError = currentPreview?.status === "error" ? currentPreview.message : "";
  const isPreviewLoading = canPreview && (!currentPreview || currentPreview.status === "loading");
  const isPreviewUnauthorized = Boolean(currentPreview?.unauthorized);
  const retryPreview = useCallback(() => setPreviewAttempt((attempt) => attempt + 1), []);

  const downloadAttachment = useCallback(async () => {
    if (isDownloading || attachment?.hasFile === false) return;
    setIsDownloading(true);
    setDownloadError("");
    setIsDownloadUnauthorized(false);
    try {
      const blob = await downloadOccurrenceProtocolAttachment(
        occurrenceSequence,
        attachment.sequence,
      );
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = attachment.fileName || attachment.displayName || "anexo";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      setDownloadError(error.message || "Não foi possível baixar o anexo.");
      setIsDownloadUnauthorized(error.status === 401);
    } finally {
      setIsDownloading(false);
    }
  }, [attachment, isDownloading, occurrenceSequence]);

  const {
    isSessionRenewing,
    renewTasyAndRetry: renewTasyAndRetryPreview,
    sessionRenewalError,
  } = useTasySessionRenewal(retryPreview);
  const {
    isSessionRenewing: isDownloadSessionRenewing,
    renewTasyAndRetry: renewTasyAndRetryDownload,
    sessionRenewalError: downloadSessionRenewalError,
  } = useTasySessionRenewal(downloadAttachment);

  useEffect(() => {
    let active = true;
    let objectUrl = "";

    async function loadPreview() {
      if (!canPreview) return;
      await Promise.resolve();
      if (!active) return;
      setPreviewState({ key: previewKey, status: "loading" });
      try {
        const blob = await getOccurrenceProtocolAttachmentContent(
          occurrenceSequence,
          attachment.sequence,
        );
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setPreviewState({
          key: previewKey,
          status: "loaded",
          url: objectUrl,
          mediaType: getAttachmentPreviewMediaType(attachment, blob.type),
        });
      } catch (error) {
        if (!active) return;
        setPreviewState({
          key: previewKey,
          status: "error",
          message: error.message || "Não foi possível visualizar o anexo.",
          unauthorized: error.status === 401,
        });
      }
    }

    void loadPreview();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attachment, canPreview, occurrenceSequence, previewAttempt, previewKey]);

  const attachmentName = attachment.displayName || attachment.fileName || "Anexo sem nome";

  return (
    <section className="audit-protocol-attachment-preview" aria-label="Prévia do anexo">
      <header className="audit-protocol-attachment-preview__header">
        <h3>{attachmentName}</h3>
        <span>Data: {formatAttachmentDate(attachment.attachedAt)}</span>
      </header>
      <div className="audit-protocol-attachment-preview__viewer">
        {attachment.hasFile === false && (
          <p role="status">Este anexo não possui um arquivo disponível.</p>
        )}
        {isPreviewLoading && <p role="status">Carregando anexo...</p>}
        {previewError && (
          <p className="audit-protocol-attachment-preview__error" role="alert">
            {previewError}
          </p>
        )}
        {sessionRenewalError && (
          <p className="audit-protocol-attachment-preview__error" role="alert">
            {sessionRenewalError}
          </p>
        )}
        {downloadError && (
          <p className="audit-protocol-attachment-preview__error" role="alert">
            {downloadError}
          </p>
        )}
        {downloadSessionRenewalError && (
          <p className="audit-protocol-attachment-preview__error" role="alert">
            {downloadSessionRenewalError}
          </p>
        )}
        {isPreviewUnauthorized && (
          <button
            type="button"
            className="audit-protocol-attachment-preview__renew-session"
            disabled={isSessionRenewing}
            onClick={renewTasyAndRetryPreview}
          >
            {isSessionRenewing ? "Renovando sessão..." : "Tentar renovar sessão Tasy"}
          </button>
        )}
        {isDownloadUnauthorized && (
          <button
            type="button"
            className="audit-protocol-attachment-preview__renew-session"
            disabled={isDownloadSessionRenewing}
            onClick={renewTasyAndRetryDownload}
          >
            {isDownloadSessionRenewing ? "Renovando sessão..." : "Tentar renovar sessão Tasy"}
          </button>
        )}
        {preview?.mediaType?.startsWith("image/") && (
          <ImageAttachmentViewer fileUrl={preview.url} fileName={attachment.fileName} />
        )}
        {preview?.mediaType === "application/pdf" && (
          <Suspense fallback={<p>Preparando visualizador de PDF...</p>}>
            <PdfAttachmentViewer fileUrl={preview.url} fileName={attachment.fileName} />
          </Suspense>
        )}
        {attachment.hasFile !== false && !canPreview && (
          <div className="audit-protocol-attachment-preview__download-card">
            <div className="audit-protocol-attachment-preview__file-icon" aria-hidden="true">
              <svg viewBox="0 0 32 32" fill="none">
                <path d="M8 3.5h10l7 7v18H8z" />
                <path d="M18 3.5v7h7M16 15v9m-4-4 4 4 4-4" />
              </svg>
            </div>
            <strong>Prévia indisponível para este formato</strong>
            <p>Baixe o anexo para abrir o arquivo no seu dispositivo.</p>
            <button
              type="button"
              className="audit-protocol-attachment-preview__download"
              disabled={isDownloading}
              onClick={downloadAttachment}
            >
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M10 2.5v9m-3.5-3.5L10 11.5l3.5-3.5M4 13v3.5h12V13" />
              </svg>
              {isDownloading ? "Baixando anexo..." : "Baixar anexo"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export default AuditProtocolAttachmentPreview;
