import { useCallback, useEffect, useState } from "react";

import useObjectUrl from "../../hooks/useObjectUrl";
import { useTasySessionRenewal } from "../../hooks/useTasySessionRenewal";
import {
  getAttachmentPreviewMediaType,
  isPreviewableAttachment,
} from "../../utils/attachmentTypes";
import { getOccurrenceAttachmentContent } from "../../services/admin/catalogs/occurrenceAttachmentsService";

function useOccurrenceAttachmentPreview({ occurrenceSequence, isActive, attachments }) {
  const [selectedSequence, setSelectedSequence] = useState(null);
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const [previewData, setPreviewData] = useState(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [isPreviewUnauthorized, setIsPreviewUnauthorized] = useState(false);
  const selectedAttachment =
    attachments.find((attachment) => attachment.sequence === selectedSequence) ?? null;
  const previewUrl = useObjectUrl(previewData?.blob);
  const preview = previewData && previewUrl ? { ...previewData, url: previewUrl } : null;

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

  useEffect(() => {
    if (!isActive || !selectedAttachment || !isPreviewableAttachment(selectedAttachment)) {
      return undefined;
    }

    let active = true;
    getOccurrenceAttachmentContent(occurrenceSequence, selectedAttachment.sequence)
      .then((blob) => {
        if (!active) return;
        setPreviewData({
          blob,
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
    };
  }, [isActive, occurrenceSequence, previewAttempt, selectedAttachment]);

  function previewAttachment(attachment) {
    setPreviewData(null);
    setPreviewError("");
    setIsPreviewUnauthorized(false);
    resetSessionRenewalError();
    setIsPreviewLoading(isPreviewableAttachment(attachment));
    setSelectedSequence(attachment.sequence);
    setPreviewAttempt((attempt) => attempt + 1);
  }

  const clearPreview = useCallback(() => setPreviewData(null), []);
  const clearSelectedAttachment = useCallback(() => {
    setSelectedSequence(null);
    setPreviewData(null);
    setPreviewError("");
    setIsPreviewLoading(false);
  }, []);

  return {
    selectedSequence,
    selectedAttachment,
    setSelectedSequence,
    preview,
    isPreviewLoading,
    previewError,
    isPreviewUnauthorized,
    isSessionRenewing,
    renewTasyAndRetryPreview,
    sessionRenewalError,
    previewAttachment,
    clearPreview,
    clearSelectedAttachment,
  };
}

export default useOccurrenceAttachmentPreview;
