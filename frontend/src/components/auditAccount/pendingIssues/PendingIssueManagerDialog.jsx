import { useMemo, useState } from "react";

import AppDialog from "../../dialog/AppDialog";
import {
  createAuditPendingIssue,
  deleteAuditPendingIssue,
  setAuditPendingIssueResolved,
  updateAuditPendingIssue,
} from "../../../services/audit/pendingIssues/auditPendingIssuesService";
import { getPendingIssuesForItem } from "./pendingIssueIdentity";
import PendingIssueForm from "./PendingIssueForm";
import "./PendingIssueManagerDialog.css";

function PendingIssueManagerDialog({ auditNumber, item, issues, isFinalized, onClose, onChanged }) {
  const [formIssue, setFormIssue] = useState(undefined);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const itemIssues = useMemo(
    () => getPendingIssuesForItem(issues, item, item.accountNumber),
    [issues, item],
  );
  const itemLabel = item.type || item.procedureDescription || item.number || "Item";

  async function submit(fields) {
    setIsSaving(true);
    setError("");
    try {
      if (formIssue) {
        await updateAuditPendingIssue(auditNumber, formIssue.id, fields);
      } else {
        await createAuditPendingIssue(auditNumber, item.accountNumber, item, fields);
      }
      setFormIssue(undefined);
      await onChanged();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível salvar a pendência.");
    } finally {
      setIsSaving(false);
    }
  }

  async function updateStatus(issue, resolved) {
    setError("");
    try {
      await setAuditPendingIssueResolved(auditNumber, issue.id, resolved);
      await onChanged();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível atualizar a pendência.");
    }
  }

  async function remove(issue) {
    if (!window.confirm(`Excluir a pendência “${issue.title}”?`)) return;
    setError("");
    try {
      await deleteAuditPendingIssue(auditNumber, issue.id);
      await onChanged();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível excluir a pendência.");
    }
  }

  return (
    <AppDialog
      title={`Pendências do item ${itemLabel}`}
      className="pending-issue-manager-dialog"
      onClose={onClose}
      closeLabel="Fechar pendências do item"
      footer={
        <button type="button" onClick={onClose}>
          Fechar
        </button>
      }
    >
      {error && (
        <p className="pending-issue-manager-error" role="alert">
          {error}
        </p>
      )}
      {formIssue !== undefined ? (
        <PendingIssueForm
          initialValue={formIssue || null}
          isSaving={isSaving}
          onCancel={() => setFormIssue(undefined)}
          onSubmit={submit}
        />
      ) : (
        <>
          {!isFinalized && (
            <div className="pending-issue-manager-toolbar">
              <button type="button" onClick={() => setFormIssue(null)}>
                + Nova pendência
              </button>
            </div>
          )}
          {itemIssues.length === 0 ? (
            <p className="pending-issue-manager-empty">Este item ainda não tem pendências.</p>
          ) : (
            <ul className="pending-issue-manager-list">
              {itemIssues.map((issue) => (
                <li key={issue.id} className={issue.resolved ? "is-resolved" : "is-pending"}>
                  <span
                    className="pending-issue-status-dot"
                    title={issue.resolved ? "Resolvida" : "Pendente"}
                    aria-label={issue.resolved ? "Resolvida" : "Pendente"}
                  />
                  <div className="pending-issue-manager-content">
                    <strong>{issue.title}</strong>
                    <p>{issue.text}</p>
                    <small>{formatIssueMetadata(issue)}</small>
                  </div>
                  {!isFinalized && (
                    <div className="pending-issue-manager-actions">
                      {issue.resolved ? (
                        <button
                          type="button"
                          className="pending-issue-reopen"
                          onClick={() => updateStatus(issue, false)}
                        >
                          Reabrir
                        </button>
                      ) : (
                        <>
                          <button type="button" onClick={() => setFormIssue(issue)}>
                            Editar
                          </button>
                          <button
                            type="button"
                            className="pending-issue-delete"
                            onClick={() => remove(issue)}
                          >
                            Excluir
                          </button>
                          <button
                            type="button"
                            className="pending-issue-resolve"
                            onClick={() => updateStatus(issue, true)}
                          >
                            Marcar como resolvida
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </AppDialog>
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

export default PendingIssueManagerDialog;
