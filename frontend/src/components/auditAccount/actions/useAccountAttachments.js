import { useEffect, useState } from "react";

import {
  addAuditAttachment,
  deleteAuditAttachment,
  getAuditAttachmentContent,
  getAuditAttachments,
} from "../../../services/auditAttachmentsService";

const previewableExtensions = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".pdf"]);

export function isPreviewable(attachment) {
  const extension = attachment.fileName.match(/\.[^.]+$/)?.[0]?.toLowerCase();
  return previewableExtensions.has(extension);
}

function isPdf(attachment) {
  return attachment?.fileName.toLowerCase().endsWith(".pdf");
}

export function formatAttachmentDate(value) {
  return (
    String(value || "")
      .trim()
      .split(/\s+/)[0] || "Data não informada"
  );
}

export function useAccountAttachments(auditNumber, isReadOnly = false) {
  const [attachments, setAttachments] = useState([]);
  const [selectedSequence, setSelectedSequence] = useState(null);
  const [attachmentToDelete, setAttachmentToDelete] = useState(null);
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const [preview, setPreview] = useState(null);
  const [listError, setListError] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [addError, setAddError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  useEffect(() => {
    let active = true;
    getAuditAttachments(auditNumber)
      .then((result) => {
        if (!active) return;
        setListError("");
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
    if (!attachment.hasFile || !isPreviewable(attachment)) return;
    setPreview(null);
    setPreviewError("");
    setIsPreviewLoading(true);
    setSelectedSequence(attachment.sequence);
    setPreviewAttempt((attempt) => attempt + 1);
  }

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
        setSelectedSequence(null);
        setPreview(null);
        setPreviewError("");
        setIsPreviewLoading(false);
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
  };
}
