import OccurrenceAttachmentDeleteDialog from "./OccurrenceAttachmentDeleteDialog";
import OccurrenceAttachmentEditorDialog from "./OccurrenceAttachmentEditorDialog";
import OccurrenceAttachmentsBrowser from "./OccurrenceAttachmentsBrowser";
import useOccurrenceAttachmentsTab from "./useOccurrenceAttachmentsTab";
import "../../components/shared/StandardButton.css";
import "../../components/auditAccount/occurrences/AuditProtocolItemDialog.css";
import "../../components/auditAccount/occurrences/AuditProtocolAttachmentPreview.css";

function OccurrenceAttachmentsTab({ occurrenceSequence, isActive }) {
  const attachments = useOccurrenceAttachmentsTab({ occurrenceSequence, isActive });

  function beginDeleteSelectedAttachment() {
    attachments.setDeleteError("");
    attachments.setOperationMessage("");
    attachments.setPendingDelete(attachments.selectedAttachment);
  }

  return (
    <div className="occurrence-rules-panel occurrence-attachments-panel">
      <header className="occurrence-rules-header">
        <div className="occurrence-filter-item-heading">
          <h3>Anexos</h3>
          {!attachments.loading && !attachments.loadError && (
            <span className="occurrence-rules-count">{attachments.attachments.length}</span>
          )}
        </div>
        {!attachments.loading && !attachments.loadError && (
          <button
            type="button"
            className="occurrence-attachment-action occurrence-attachment-action--primary"
            onClick={attachments.openAddEditor}
          >
            Adicionar anexo
          </button>
        )}
      </header>

      {attachments.operationMessage && (
        <p
          className="occurrences-catalog-message is-success occurrence-attachment-operation-message"
          role="status"
        >
          {attachments.operationMessage}
        </p>
      )}

      {attachments.loading ? (
        <p className="occurrences-catalog-empty" role="status">
          Carregando anexos...
        </p>
      ) : attachments.loadError ? (
        <div className="occurrences-catalog-message is-error" role="alert">
          <span>{attachments.loadError}</span>
          <button type="button" onClick={() => void attachments.loadAttachments()}>
            Tentar novamente
          </button>
        </div>
      ) : (
        <OccurrenceAttachmentsBrowser
          occurrenceSequence={occurrenceSequence}
          attachments={attachments.attachments}
          selectedSequence={attachments.selectedSequence}
          selectedAttachment={attachments.selectedAttachment}
          previewAttachment={attachments.previewAttachment}
          openEditEditor={attachments.openEditEditor}
          onDelete={beginDeleteSelectedAttachment}
          preview={attachments.preview}
          isPreviewLoading={attachments.isPreviewLoading}
          previewError={attachments.previewError}
          sessionRenewalError={attachments.sessionRenewalError}
          isPreviewUnauthorized={attachments.isPreviewUnauthorized}
          isSessionRenewing={attachments.isSessionRenewing}
          renewTasyAndRetryPreview={attachments.renewTasyAndRetryPreview}
        />
      )}

      <OccurrenceAttachmentEditorDialog
        editorMode={attachments.editorMode}
        editorValues={attachments.editorValues}
        setEditorValues={attachments.setEditorValues}
        editorFile={attachments.editorFile}
        setEditorFile={attachments.setEditorFile}
        editorError={attachments.editorError}
        editorFileInputRef={attachments.editorFileInputRef}
        isSaving={attachments.isSaving}
        onClose={() => attachments.setEditorMode(null)}
        onSave={attachments.saveAttachment}
      />

      <OccurrenceAttachmentDeleteDialog
        attachment={attachments.pendingDelete}
        isDeleting={attachments.isDeleting}
        error={attachments.deleteError}
        onClose={() => attachments.setPendingDelete(null)}
        onConfirm={attachments.confirmDeleteAttachment}
      />
    </div>
  );
}

export default OccurrenceAttachmentsTab;
