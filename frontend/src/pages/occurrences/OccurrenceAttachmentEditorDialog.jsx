import AppDialog from "../../components/dialog/AppDialog";

function OccurrenceAttachmentEditorDialog({
  editorMode,
  editorValues,
  setEditorValues,
  editorFile,
  setEditorFile,
  editorError,
  editorFileInputRef,
  isSaving,
  onClose,
  onSave,
}) {
  if (!editorMode) return null;

  return (
    <AppDialog
      title={editorMode === "add" ? "Adicionar anexo" : "Editar anexo"}
      subtitle="Gerencie os arquivos vinculados a esta ocorrência."
      className="occurrence-attachment-editor-dialog"
      onClose={() => !isSaving && onClose()}
      footer={
        <>
          <button type="button" disabled={isSaving} onClick={onClose}>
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
        onSubmit={onSave}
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
  );
}

export default OccurrenceAttachmentEditorDialog;
