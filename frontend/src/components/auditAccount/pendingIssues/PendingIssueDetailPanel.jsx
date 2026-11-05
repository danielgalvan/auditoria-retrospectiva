import PendingIssueForm from "./PendingIssueForm";

function PendingIssueDetailPanel({
  itemIssues,
  selectedIssue,
  formIssue,
  isSaving,
  isReadOnly,
  isFinalized,
  onCancel,
  onSubmit,
}) {
  return (
    <section className="pending-issue-manager-detail" aria-label="Detalhes da pendência">
      {formIssue !== undefined ? (
        <div className="pending-issue-manager-form-panel">
          <h3>{formIssue ? "Editar pendência" : "Nova pendência"}</h3>
          <PendingIssueForm
            initialValue={formIssue || null}
            isSaving={isSaving}
            onCancel={onCancel}
            onSubmit={onSubmit}
          />
        </div>
      ) : selectedIssue ? (
        <>
          <div className="pending-issue-manager-detail-header">
            <span
              className={`pending-issue-status-dot${selectedIssue.resolved ? " is-resolved" : ""}`}
              aria-hidden="true"
            />
            <h3>{selectedIssue.title}</h3>
            <span
              className={`pending-issue-manager-status${selectedIssue.resolved ? " is-resolved" : ""}`}
            >
              {selectedIssue.resolved ? "Resolvida" : "Pendente"}
            </span>
          </div>
          <p className="pending-issue-manager-detail-text">{selectedIssue.text}</p>
          {formatIssueMetadata(selectedIssue) && (
            <p className="pending-issue-manager-detail-metadata">
              {formatIssueMetadata(selectedIssue)}
            </p>
          )}
        </>
      ) : (
        <p className="pending-issue-manager-detail-empty">
          {itemIssues.length === 0
            ? isReadOnly || isFinalized
              ? "Nenhuma pendência registrada para este item."
              : "Clique em Nova pendência para registrar a primeira deste item."
            : "Selecione uma pendência para consultar os detalhes."}
        </p>
      )}
    </section>
  );
}

function formatIssueMetadata(issue) {
  const parts = [];
  if (issue.createdBy)
    parts.push(`Criada por ${issue.createdBy}${formatDateSuffix(issue.createdAt)}`);
  if (issue.updatedBy)
    parts.push(`Editada por ${issue.updatedBy}${formatDateSuffix(issue.updatedAt)}`);
  if (issue.resolvedBy) {
    parts.push(`Última resolução por ${issue.resolvedBy}${formatDateSuffix(issue.resolvedAt)}`);
  }
  return parts.join(" · ");
}

function formatDateSuffix(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : ` em ${date.toLocaleString("pt-BR")}`;
}

export default PendingIssueDetailPanel;
