import { useCallback, useEffect, useState } from "react";

import useObjectUrl from "../../../../hooks/useObjectUrl";
import {
  addAuditAttachment,
  deleteAuditAttachment,
  getAccountAttachmentContent,
  getAccountAttachments,
  getAuditAttachmentContent,
  getAuditAttachments,
} from "../../../../services/attachments/auditAttachmentsService";
import {
  getAttachmentPreviewMediaType,
  isPreviewableAttachment,
} from "../../../../utils/attachmentTypes";

export { isPreviewableAttachment as isPreviewable };

export function formatAttachmentDate(value) {
  return (
    String(value || "")
      .trim()
      .split(/\s+/)[0] || "Data não informada"
  );
}

export function useAccountAttachments(
  auditNumber,
  isReadOnly = false,
  source = "analysis",
  enabled = true,
) {
  const [attachments, setAttachments] = useState([]);
  const [selectedSequence, setSelectedSequence] = useState(null);
  const [attachmentToDelete, setAttachmentToDelete] = useState(null);
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const [previewData, setPreviewData] = useState(null);
  const [listError, setListError] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [isPreviewUnauthorized, setIsPreviewUnauthorized] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [addError, setAddError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [loadedAuditNumber, setLoadedAuditNumber] = useState(null);
  const [listErrorAuditNumber, setListErrorAuditNumber] = useState(null);
  const previewUrl = useObjectUrl(previewData?.blob);
  const preview = previewData && previewUrl ? { ...previewData, url: previewUrl } : null;

  const previewAttachment = useCallback((attachment) => {
    setPreviewData(null);
    setPreviewError("");
    setIsPreviewUnauthorized(false);
    setSelectedSequence(attachment?.sequence ?? null);
    setIsPreviewLoading(Boolean(attachment?.hasFile && isPreviewableAttachment(attachment)));
    setPreviewAttempt((attempt) => attempt + 1);
  }, []);

  useEffect(() => {
    if (!enabled || loadedAuditNumber === auditNumber) return undefined;

    let active = true;
    const getAttachments = source === "account" ? getAccountAttachments : getAuditAttachments;
    getAttachments(auditNumber)
      .then((result) => {
        if (!active) return;
        setIsLoading(false);
        setLoadedAuditNumber(auditNumber);
        setListErrorAuditNumber(null);
        setListError("");
        setAttachments(result);
        previewAttachment(result[0] ?? null);
      })
      .catch((error) => {
        if (active) {
          setIsLoading(false);
          setListErrorAuditNumber(auditNumber);
          setListError(error.message);
        }
      });
    return () => {
      active = false;
    };
  }, [auditNumber, enabled, loadedAuditNumber, previewAttachment, source]);

  const selectedAttachment =
    loadedAuditNumber === auditNumber
      ? (attachments.find((attachment) => attachment.sequence === selectedSequence) ?? null)
      : null;
  const currentListError = listErrorAuditNumber === auditNumber ? listError : "";
  const isCurrentListLoading =
    isLoading || (loadedAuditNumber !== auditNumber && listErrorAuditNumber !== auditNumber);

  useEffect(() => {
    if (!enabled) return undefined;
    if (
      !selectedAttachment ||
      !selectedAttachment.hasFile ||
      !isPreviewableAttachment(selectedAttachment)
    ) {
      return undefined;
    }

    let active = true;
    const getAttachmentContent =
      source === "account" ? getAccountAttachmentContent : getAuditAttachmentContent;
    getAttachmentContent(auditNumber, selectedAttachment.sequence)
      .then((blob) => {
        if (!active) return;
        setPreviewData({
          blob,
          mediaType: getAttachmentPreviewMediaType(selectedAttachment, blob.type),
        });
      })
      .catch((error) => {
        if (active) {
          setPreviewError(error.message);
          setIsPreviewUnauthorized(
            error.status === 401 &&
              (/Tasy/i.test(error.message) ||
                /login novamente para .*o anexo/i.test(error.message)),
          );
        }
      })
      .finally(() => {
        if (active) setIsPreviewLoading(false);
      });

    return () => {
      active = false;
    };
  }, [auditNumber, enabled, selectedAttachment, previewAttempt, source]);

  async function confirmDeleteAttachment() {
    if (!attachmentToDelete || isReadOnly || isDeleting) return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      await deleteAuditAttachment(auditNumber, attachmentToDelete.sequence);
      setAttachments((current) =>
        current.filter((attachment) => attachment.sequence !== attachmentToDelete.sequence),
      );
      if (selectedSequence === attachmentToDelete.sequence) {
        const nextAttachment =
          attachments.find((attachment) => attachment.sequence !== attachmentToDelete.sequence) ??
          null;
        previewAttachment(nextAttachment);
      }
      setAttachmentToDelete(null);
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleAttachmentSelected(event) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || isReadOnly || isAdding) return;

    setIsAdding(true);
    setAddError("");
    try {
      const createdAttachment = await addAuditAttachment(auditNumber, file);
      setAttachments((current) =>
        [
          createdAttachment,
          ...current.filter((item) => item.sequence !== createdAttachment.sequence),
        ].sort((left, right) => right.sequence - left.sequence),
      );
      if (!selectedSequence) previewAttachment(createdAttachment);
    } catch (error) {
      setAddError(error.message);
    } finally {
      setIsAdding(false);
    }
  }

  return {
    addError,
    attachmentToDelete,
    attachments,
    confirmDeleteAttachment,
    deleteError,
    handleAttachmentSelected,
    isAdding,
    isDeleting,
    isLoading: isCurrentListLoading,
    isPreviewLoading,
    isPreviewUnauthorized,
    listError: currentListError,
    preview,
    previewAttachment,
    previewError,
    selectedAttachment,
    selectedSequence,
    setAttachmentToDelete,
    setDeleteError,
  };
}
