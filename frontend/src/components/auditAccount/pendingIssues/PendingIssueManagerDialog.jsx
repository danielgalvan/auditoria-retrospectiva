import AppDialog from "../../dialog/AppDialog";
import PendingIssueDetailPanel from "./PendingIssueDetailPanel";
import PendingIssueListPanel from "./PendingIssueListPanel";
import usePendingIssueManager from "./usePendingIssueManager";
import "./PendingIssueManagerDialog.css";

function PendingIssueManagerDialog({
  auditNumber,
  item,
  issues,
  isFinalized,
  isReadOnly = false,
  onClose,
  onChanged,
}) {
  const manager = usePendingIssueManager({
    auditNumber,
    item,
    issues,
    isFinalized,
    isReadOnly,
    onChanged,
  });

  return (
    <AppDialog
      title={`Pendências do item ${manager.itemLabel}`}
      className="pending-issue-manager-dialog"
      onClose={onClose}
      closeLabel="Fechar pendências do item"
      footer={
        <button type="button" onClick={onClose}>
          Fechar
        </button>
      }
    >
      {manager.error && (
        <p className="pending-issue-manager-error" role="alert">
          {manager.error}
        </p>
      )}
      <div className="pending-issue-manager-toolbar">
        <strong className="pending-issue-manager-count">
          Pendências <span>{manager.itemIssues.length}</span>
        </strong>
        {!isFinalized && !isReadOnly && manager.formIssue === undefined && (
          <div className="pending-issue-manager-toolbar-actions">
            <button type="button" className="is-primary" onClick={manager.beginCreate}>
              Nova pendência
            </button>
            <button
              type="button"
              disabled={!manager.selectedIssue || manager.selectedIssue.resolved}
              onClick={manager.beginEdit}
            >
              Editar
            </button>
            <button
              type="button"
              className="pending-issue-delete"
              disabled={!manager.selectedIssue || manager.selectedIssue.resolved}
              onClick={() => manager.selectedIssue && void manager.remove(manager.selectedIssue)}
            >
              Excluir
            </button>
            <button
              type="button"
              className="pending-issue-status-action"
              disabled={!manager.selectedIssue}
              onClick={() =>
                manager.selectedIssue &&
                void manager.updateStatus(manager.selectedIssue, !manager.selectedIssue.resolved)
              }
            >
              {manager.selectedIssue?.resolved ? "Reabrir" : "Marcar como resolvida"}
            </button>
          </div>
        )}
      </div>

      <div className="pending-issue-manager-workspace">
        <PendingIssueListPanel
          itemIssues={manager.itemIssues}
          selectedIssue={manager.selectedIssue}
          formIssue={manager.formIssue}
          onSelect={manager.selectIssue}
        />
        <PendingIssueDetailPanel
          itemIssues={manager.itemIssues}
          selectedIssue={manager.selectedIssue}
          formIssue={manager.formIssue}
          isSaving={manager.isSaving}
          isReadOnly={isReadOnly}
          isFinalized={isFinalized}
          onCancel={manager.cancelForm}
          onSubmit={manager.submit}
        />
      </div>
    </AppDialog>
  );
}

export default PendingIssueManagerDialog;
