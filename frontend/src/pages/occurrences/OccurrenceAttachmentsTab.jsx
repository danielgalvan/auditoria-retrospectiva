import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";

import ImageAttachmentViewer from "../../components/auditAccount/actions/attachments/ImageAttachmentViewer";
import AppDialog from "../../components/dialog/AppDialog";
import "../../components/shared/StandardButton.css";
import { useTasySessionRenewal } from "../../hooks/useTasySessionRenewal";
import {
  getAttachmentPreviewMediaType,
  isPreviewableAttachment,
} from "../../utils/attachmentTypes";
import {
  addOccurrenceAttachment,
  deleteOccurrenceAttachment,
  getOccurrenceAttachmentContent,
  getOccurrenceAttachmentDownloadUrl,
  getOccurrenceAttachments,
  updateOccurrenceAttachment,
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

function getLocalDateInputValue() {
  const today = new Date();
  const offset = today.getTimezoneOffset();
  return new Date(today.getTime() - offset * 60_000).toISOString().slice(0, 10);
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
        return result;
      } catch (error) {
        if (isCurrent()) setLoadError(error.message || "Não foi possível consultar os anexos.");
        return null;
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
      setPreview(null);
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
      if (selectedSequence === pendingDelete.sequence) {
        setSelectedSequence(null);
        setPreview(null);
        setPreviewError("");
        setIsPreviewLoading(false);
      }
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

  return (
    <div className="occurrence-rules-panel occurrence-attachments-panel">
      <header className="occurrence-rules-header">
        <div className="occurrence-filter-item-heading">
          <h3>Anexos</h3>
          {!loading && !loadError && (
            <span className="occurrence-rules-count">{attachments.length}</span>
          )}
        </div>
        {!loading && !loadError && (
          <button
            type="button"
            className="occurrence-attachment-action occurrence-attachment-action--primary"
            onClick={openAddEditor}
          >
            Adicionar anexo
          </button>
        )}
      </header>

      {operationMessage && (
        <p
          className="occurrences-catalog-message is-success occurrence-attachment-operation-message"
          role="status"
        >
          {operationMessage}
        </p>
      )}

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
      ) : (
        <div className="occurrence-attachments-browser">
          <div className="audit-protocol-item-dialog__layout occurrence-attachments-layout">
            <nav
              className="audit-protocol-item-dialog__attachments"
              aria-label="Anexos da ocorrência"
            >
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
                  <h3>
                    {selectedAttachment?.displayName || selectedAttachment?.fileName || "Prévia"}
                  </h3>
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
                        onClick={() => {
                          setDeleteError("");
                          setOperationMessage("");
                          setPendingDelete(selectedAttachment);
                        }}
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
      )}

      {editorMode && (
        <AppDialog
          title={editorMode === "add" ? "Adicionar anexo" : "Editar anexo"}
          subtitle="Gerencie os arquivos vinculados a esta ocorrência."
          className="occurrence-attachment-editor-dialog"
          onClose={() => !isSaving && setEditorMode(null)}
          footer={
            <>
              <button type="button" disabled={isSaving} onClick={() => setEditorMode(null)}>
                Cancelar
              </button>
              <button type="submit" form="occurrence-attachment-editor-form" disabled={isSaving}>
                {isSaving ? "Salvando..." : "Salvar"}
              </button>
            </>
          }
        >
          <form
            id="occurrence-attachment-editor-form"
            className="occurrence-attachment-editor"
            onSubmit={saveAttachment}
          >
            <label>
              Nome do anexo
              <input
                autoFocus
                required
                maxLength={255}
                value={editorValues.displayName}
                onChange={(event) =>
                  setEditorValues((values) => ({ ...values, displayName: event.target.value }))
                }
              />
            </label>
            <label>
              Data do anexo
              <input
                type="date"
                required
                value={editorValues.attachedAt}
                onChange={(event) =>
                  setEditorValues((values) => ({ ...values, attachedAt: event.target.value }))
                }
              />
            </label>
            <div className="occurrence-attachment-file-field">
              <span className="occurrence-attachment-file-label">
                {editorMode === "add" ? "Arquivo" : "Substituir arquivo (opcional)"}
              </span>
              <div className="occurrence-attachment-file-picker">
                <input
                  ref={editorFileInputRef}
                  id="occurrence-attachment-file-input"
                  className="occurrence-attachment-file-input"
                  type="file"
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={(event) => {
                    const file = event.target.files?.[0] || null;
                    setEditorFile(file);
                    if (file && editorMode === "add" && !editorValues.displayName) {
                      setEditorValues((values) => ({ ...values, displayName: file.name }));
                    }
                  }}
                />
                <button
                  type="button"
                  className="standard-button occurrence-attachment-file-picker-button"
                  onClick={() => editorFileInputRef.current?.click()}
                  disabled={isSaving}
                  aria-controls="occurrence-attachment-file-input"
                  aria-required={editorMode === "add"}
                >
                  Escolher arquivo
                </button>
                <span className="occurrence-attachment-file-name" aria-live="polite">
                  {editorFile?.name || "Nenhum arquivo escolhido"}
                </span>
              </div>
            </div>
            {editorError && (
              <p className="occurrence-attachment-editor-error" role="alert">
                {editorError}
              </p>
            )}
          </form>
        </AppDialog>
      )}

      {pendingDelete && (
        <AppDialog
          title="Excluir anexo?"
          subtitle={`O arquivo “${pendingDelete.displayName || pendingDelete.fileName}” será removido desta ocorrência.`}
          className="occurrence-attachment-editor-dialog"
          onClose={() => !isDeleting && setPendingDelete(null)}
          footer={
            <>
              <button type="button" disabled={isDeleting} onClick={() => setPendingDelete(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="occurrence-attachment-confirm-delete"
                disabled={isDeleting}
                onClick={confirmDeleteAttachment}
              >
                {isDeleting ? "Excluindo..." : "Excluir anexo"}
              </button>
            </>
          }
        >
          <p>Essa ação exclui o vínculo do anexo no Tasy.</p>
          {deleteError && (
            <p className="occurrence-attachment-editor-error" role="alert">
              {deleteError}
            </p>
          )}
        </AppDialog>
      )}
    </div>
  );
}

export default OccurrenceAttachmentsTab;
