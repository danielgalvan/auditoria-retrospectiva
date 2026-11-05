import { useRef, useState } from "react";

import {
  addOccurrenceAttachment,
  deleteOccurrenceAttachment,
  updateOccurrenceAttachment,
} from "../../services/admin/catalogs/occurrenceAttachmentsService";
import { getLocalDateInputValue } from "./occurrenceAttachmentUtils";

function useOccurrenceAttachmentManagement({
  occurrenceSequence,
  selectedSequence,
  selectedAttachment,
  setSelectedSequence,
  loadAttachments,
  clearPreview,
  clearSelectedAttachment,
}) {
  const [editorMode, setEditorMode] = useState(null);
  const [editorValues, setEditorValues] = useState({ displayName: "", attachedAt: "" });
  const [editorFile, setEditorFile] = useState(null);
  const [editorError, setEditorError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [operationMessage, setOperationMessage] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const editorFileInputRef = useRef(null);

  function openAddEditor() {
    setEditorMode("add");
    setEditorValues({ displayName: "", attachedAt: getLocalDateInputValue() });
    setEditorFile(null);
    setEditorError("");
    setOperationMessage("");
  }

  function openEditEditor(attachment) {
    setEditorMode("edit");
    setEditorValues({
      displayName: attachment.displayName || attachment.fileName || "",
      attachedAt: attachment.attachedAt?.slice(0, 10) || getLocalDateInputValue(),
    });
    setEditorFile(null);
    setEditorError("");
    setOperationMessage("");
  }

  async function saveAttachment(event) {
    event.preventDefault();
    if (editorMode === "add" && !editorFile) {
      setEditorError("Selecione um arquivo para anexar.");
      return;
    }
    setIsSaving(true);
    setEditorError("");
    const payload = {
      file: editorFile || undefined,
      displayName: editorValues.displayName.trim(),
      attachedAt: editorValues.attachedAt,
    };
    try {
      const saved =
        editorMode === "add"
          ? await addOccurrenceAttachment(occurrenceSequence, payload)
          : await updateOccurrenceAttachment(
              occurrenceSequence,
              selectedAttachment.sequence,
              payload,
            );
      setEditorMode(null);
      clearPreview();
      await loadAttachments();
      setSelectedSequence(saved?.sequence ?? selectedAttachment?.sequence ?? null);
      setOperationMessage(
        editorMode === "add"
          ? "Anexo adicionado."
          : saved?.storageCleanupPending
            ? "Anexo atualizado; a limpeza do arquivo antigo ficou pendente no storage."
            : "Anexo atualizado.",
      );
    } catch (error) {
      setEditorError(error.message || "Não foi possível salvar o anexo.");
    } finally {
      setIsSaving(false);
    }
  }

  async function confirmDeleteAttachment() {
    if (!pendingDelete) return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      const result = await deleteOccurrenceAttachment(occurrenceSequence, pendingDelete.sequence);
      if (selectedSequence === pendingDelete.sequence) clearSelectedAttachment();
      setPendingDelete(null);
      await loadAttachments();
      setOperationMessage(
        result?.storageCleanupPending
          ? "Anexo removido da ocorrência; a limpeza do arquivo ficou pendente no storage."
          : "Anexo excluído.",
      );
    } catch (error) {
      setDeleteError(error.message || "Não foi possível excluir o anexo.");
    } finally {
      setIsDeleting(false);
    }
  }

  return {
    editorMode,
    setEditorMode,
    editorValues,
    setEditorValues,
    editorFile,
    setEditorFile,
    editorError,
    editorFileInputRef,
    isSaving,
    pendingDelete,
    setPendingDelete,
    isDeleting,
    operationMessage,
    setOperationMessage,
    deleteError,
    setDeleteError,
    openAddEditor,
    openEditEditor,
    saveAttachment,
    confirmDeleteAttachment,
  };
}

export default useOccurrenceAttachmentManagement;
