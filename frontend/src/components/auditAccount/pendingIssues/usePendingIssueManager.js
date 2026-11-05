import { useMemo, useState } from "react";

import {
  createAuditPendingIssue,
  deleteAuditPendingIssue,
  setAuditPendingIssueResolved,
  updateAuditPendingIssue,
} from "../../../services/audit/pendingIssues/auditPendingIssuesService";
import { getPendingIssuesForItem } from "./pendingIssueIdentity";

function usePendingIssueManager({ auditNumber, item, issues, isFinalized, isReadOnly, onChanged }) {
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

  function beginCreate() {
    setSelectedIssueId(null);
    setFormIssue(null);
  }

  function beginEdit() {
    if (!selectedIssue) return;
    setSelectedIssueId(selectedIssue.id);
    setError("");
    setFormIssue(selectedIssue);
  }

  function selectIssue(issue) {
    setFormIssue(undefined);
    setError("");
    setSelectedIssueId(issue.id);
  }

  function cancelForm() {
    setFormIssue(undefined);
    setError("");
  }

  return {
    formIssue,
    setFormIssue,
    isSaving,
    error,
    itemIssues,
    selectedIssue,
    itemLabel,
    submit,
    updateStatus,
    remove,
    beginCreate,
    beginEdit,
    selectIssue,
    cancelForm,
  };
}

export default usePendingIssueManager;
