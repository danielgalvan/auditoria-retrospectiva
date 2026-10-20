import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";

import AppDialog from "../../dialog/AppDialog";
import ImageAttachmentViewer from "../actions/attachments/ImageAttachmentViewer";
import { getOccurrenceProtocolAttachmentContent } from "../../../services/audit/occurrenceProtocolsService";
import { useTasySessionRenewal } from "../../../hooks/useTasySessionRenewal";
import { getAttachmentPreviewMediaType } from "../../../utils/attachmentTypes";
import "./AuditProtocolAttachmentDialog.css";

const PdfAttachmentViewer = lazy(() => import("../actions/attachments/PdfAttachmentViewer"));

function AuditProtocolAttachmentDialog({ occurrenceSequence, attachment, onClose }) {
  const [previewState, setPreviewState] = useState(null);
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const previewKey = `${occurrenceSequence}:${attachment.sequence}`;
  const currentPreview = previewState?.key === previewKey ? previewState : null;
  const preview = currentPreview?.status === "loaded" ? currentPreview : null;
  const previewError = currentPreview?.status === "error" ? currentPreview.message : "";
  const isPreviewLoading = !currentPreview || currentPreview.status === "loading";
  const isPreviewUnauthorized = Boolean(currentPreview?.unauthorized);
  const retryPreview = useCallback(() => setPreviewAttempt((attempt) => attempt + 1), []);
  const {
    isSessionRenewing,
    renewTasyAndRetry: renewTasyAndRetryPreview,
    sessionRenewalError,
  } = useTasySessionRenewal(retryPreview);

  useEffect(() => {
    let active = true;
    let objectUrl = "";

    async function loadPreview() {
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
  }, [attachment, occurrenceSequence, previewAttempt, previewKey]);

  const attachmentName = attachment.displayName || attachment.fileName || "Anexo sem nome";

  return createPortal(
    <AppDialog
      title={attachmentName}
      className="audit-protocol-attachment-dialog"
      onClose={onClose}
      closeLabel="Fechar visualização do anexo"
      footer={
        <button type="button" onClick={onClose}>
          Fechar
        </button>
      }
    >
      <div className="audit-protocol-attachment-dialog__viewer">
        {isPreviewLoading && <p role="status">Carregando anexo...</p>}
        {previewError && (
          <p className="audit-protocol-attachment-dialog__error" role="alert">
            {previewError}
          </p>
        )}
        {sessionRenewalError && (
          <p className="audit-protocol-attachment-dialog__error" role="alert">
            {sessionRenewalError}
          </p>
        )}
        {isPreviewUnauthorized && (
          <button
            type="button"
            className="audit-protocol-attachment-dialog__renew-session"
            disabled={isSessionRenewing}
            onClick={renewTasyAndRetryPreview}
          >
            {isSessionRenewing ? "Renovando sessão..." : "Tentar renovar sessão Tasy"}
          </button>
        )}
        {preview?.mediaType?.startsWith("image/") && (
          <ImageAttachmentViewer
            fileUrl={preview.url}
            fileName={attachment.fileName}
            showFileName={false}
          />
        )}
        {preview?.mediaType === "application/pdf" && (
          <Suspense fallback={<p>Preparando visualizador de PDF...</p>}>
            <PdfAttachmentViewer
              fileUrl={preview.url}
              fileName={attachment.fileName}
              showFileName={false}
            />
          </Suspense>
        )}
      </div>
    </AppDialog>,
    document.body,
  );
}

export default AuditProtocolAttachmentDialog;
