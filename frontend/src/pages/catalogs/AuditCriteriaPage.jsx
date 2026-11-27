import { useCallback, useEffect, useState } from "react";

import {
  getAuditCriteria,
  saveAuditCriterion,
  setAuditCriterionActive,
  updateAuditCriterion,
} from "../../services/admin/catalogs/auditCriteriaService";
import AuditCriterionFormDialog from "./AuditCriterionFormDialog";
import "./AuditCriteriaPage.css";

function AuditCriteriaPage() {
  const [criteria, setCriteria] = useState([]);
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busySequence, setBusySequence] = useState(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const load = useCallback(async () => {
    try {
      setCriteria(await getAuditCriteria());
      setError("");
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getAuditCriteria()
      .then((items) => {
        if (active) setCriteria(items);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(payload) {
    setSaving(true);
    try {
      if (editing) await updateAuditCriterion(editing.sequence, payload);
      else await saveAuditCriterion(payload);
      setCreating(false);
      setEditing(null);
      setFeedback("Critério salvo.");
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(criterion) {
    setBusySequence(criterion.sequence);
    setError("");
    setFeedback("");
    try {
      await setAuditCriterionActive(criterion.sequence, !criterion.active);
      setFeedback(criterion.active ? "Critério inativado." : "Critério ativado.");
      await load();
    } catch (statusError) {
      setError(statusError.message);
    } finally {
      setBusySequence(null);
    }
  }

  return (
    <section className="card-container audit-criteria-page" aria-label="Critérios de auditoria">
      <header className="audit-criteria-header">
        <div>
          <h2>Critérios de Auditoria</h2>
          <p>Defina regras de valor ou procedimentos para localizar análises.</p>
        </div>
        <button
          type="button"
          className="audit-criteria-button is-primary"
          onClick={() => setCreating(true)}
        >
          Novo critério
        </button>
      </header>
      {feedback && (
        <p className="audit-criteria-feedback" role="status">
          {feedback}
        </p>
      )}
      {error && (
        <p className="audit-criteria-error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">Carregando critérios...</p>
      ) : (
        <div className="audit-criteria-table-wrap">
          <table className="audit-criteria-table">
            <thead>
              <tr>
                <th>Critério</th>
                <th>Regra</th>
                <th>Vigência</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {criteria.map((criterion) => (
                <tr key={criterion.sequence}>
                  <td>{criterion.name}</td>
                  <td>
                    {criterion.ruleType === "V"
                      ? "Faixa de valores"
                      : criterion.procedureLogic === "E"
                        ? "Procedimentos (E)"
                        : "Procedimentos (OU)"}
                  </td>
                  <td>
                    {formatDate(criterion.validFrom)} –{" "}
                    {criterion.validTo ? formatDate(criterion.validTo) : "Sem fim"}
                  </td>
                  <td>
                    <span
                      className={`audit-criterion-status ${criterion.active ? "is-active" : "is-inactive"}`}
                    >
                      {criterion.active ? "Ativo" : "Inativo"}
                    </span>
                    <span
                      className={`audit-criterion-status ${criterion.validityStatus === "V" ? "is-active" : "is-outside"}`}
                    >
                      {criterion.validityStatus === "V" ? "Vigente" : "Fora da vigência"}
                    </span>
                  </td>
                  <td className="audit-criteria-actions">
                    <button
                      type="button"
                      className="audit-criteria-button"
                      onClick={() => setEditing(criterion)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="audit-criteria-button"
                      disabled={busySequence === criterion.sequence}
                      onClick={() => void handleStatusChange(criterion)}
                    >
                      {criterion.active ? "Inativar" : "Ativar"}
                    </button>
                  </td>
                </tr>
              ))}
              {criteria.length === 0 && (
                <tr>
                  <td className="audit-criteria-empty" colSpan="5">
                    Nenhum critério cadastrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {(creating || editing) && (
        <AuditCriterionFormDialog
          key={creating ? "new" : editing.sequence}
          criterion={creating ? null : editing}
          saving={saving}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSave={handleSave}
        />
      )}
    </section>
  );
}

function formatDate(value) {
  if (!value) return "—";
  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

export default AuditCriteriaPage;
