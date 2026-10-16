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

function PendingIssueManagerDialog({
  auditNumber,
  item,
  issues,
  isFinalized,
  isReadOnly = false,
  onClose,
  onChanged,
}) {
  const [formIssue, setFormIssue] = useState(undefined);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const itemIssues = useMemo(
    () => getPendingIssuesForItem(issues, item, item.accountNumber),
    [issues, item],
  );
  const [selectedIssueId, setSelectedIssueId] = useState(null);
  const selectedIssue =
    itemIssues.find((issue) => String(issue.id) === String(selectedIssueId)) ||
    (formIssue === undefined ? itemIssues[0] : null) ||
    null;
  const itemLabel = item.type || item.procedureDescription || item.number || "Item";

  async function submit(fields) {
    if (isReadOnly || isFinalized) return;
    setIsSaving(true);
    setError("");
    try {
      if (formIssue) {
        await updateAuditPendingIssue(auditNumber, formIssue.id, fields);
        setSelectedIssueId(formIssue.id);
      } else {
        const createdIssue = await createAuditPendingIssue(
          auditNumber,
          item.accountNumber,
          item,
          fields,
        );
        if (createdIssue?.id != null) setSelectedIssueId(createdIssue.id);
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
    if (isReadOnly || isFinalized) return;
    setError("");
    try {
      await setAuditPendingIssueResolved(auditNumber, issue.id, resolved);
      await onChanged();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível atualizar a pendência.");
    }
  }

  async function remove(issue) {
    if (isReadOnly || isFinalized || issue.resolved) return;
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
      <div className="pending-issue-manager-toolbar">
        <strong className="pending-issue-manager-count">
          Pendências <span>{itemIssues.length}</span>
        </strong>
        {!isFinalized && !isReadOnly && formIssue === undefined && (
          <div className="pending-issue-manager-toolbar-actions">
            <button
              type="button"
              className="is-primary"
              onClick={() => {
                setSelectedIssueId(null);
                setFormIssue(null);
              }}
            >
              Nova pendência
            </button>
            <button
              type="button"
              disabled={!selectedIssue || selectedIssue.resolved}
              onClick={() => {
                setSelectedIssueId(selectedIssue.id);
                setError("");
                setFormIssue(selectedIssue);
              }}
            >
              Editar
            </button>
            <button
              type="button"
              className="pending-issue-delete"
              disabled={!selectedIssue || selectedIssue.resolved}
              onClick={() => selectedIssue && remove(selectedIssue)}
            >
              Excluir
            </button>
            <button
              type="button"
              className="pending-issue-status-action"
              disabled={!selectedIssue}
              onClick={() => selectedIssue && updateStatus(selectedIssue, !selectedIssue.resolved)}
            >
              {selectedIssue?.resolved ? "Reabrir" : "Marcar como resolvida"}
            </button>
          </div>
        )}
      </div>

      <div className="pending-issue-manager-workspace">
        <section className="pending-issue-manager-list-panel" aria-label="Lista de pendências">
          {itemIssues.length === 0 ? (
            <p className="pending-issue-manager-empty">Este item ainda não tem pendências.</p>
          ) : (
            <ul className="pending-issue-manager-list">
              {itemIssues.map((issue) => {
                const isSelected = String(issue.id) === String(selectedIssue?.id);
                return (
                  <li key={issue.id}>
                    <button
                      type="button"
                      className={`pending-issue-manager-row${isSelected ? " is-selected" : ""}`}
                      aria-pressed={isSelected}
                      aria-label={`${issue.resolved ? "Resolvida" : "Pendente"}: ${issue.title}`}
                      disabled={formIssue !== undefined}
                      onClick={() => {
                        setFormIssue(undefined);
                        setError("");
                        setSelectedIssueId(issue.id);
                      }}
                    >
                      <span
                        className={`pending-issue-status-dot${issue.resolved ? " is-resolved" : ""}`}
                        aria-hidden="true"
                      />
                      <span className="pending-issue-manager-row-title">{issue.title}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="pending-issue-manager-detail" aria-label="Detalhes da pendência">
          {formIssue !== undefined ? (
            <div className="pending-issue-manager-form-panel">
              <h3>{formIssue ? "Editar pendência" : "Nova pendência"}</h3>
              <PendingIssueForm
                initialValue={formIssue || null}
                isSaving={isSaving}
                onCancel={() => {
                  setFormIssue(undefined);
                  setError("");
                }}
                onSubmit={submit}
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
      </div>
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
