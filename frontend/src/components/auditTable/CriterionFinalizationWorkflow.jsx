import { useEffect, useMemo, useState } from "react";

import AppDialog from "../dialog/AppDialog";
import "./CriterionFinalization.css";
import ManagerCriterionAuditTable from "./ManagerCriterionAuditTable";
import {
  executeCriterionFinalization,
  getAuditCriteria,
  previewCriterionFinalization,
} from "../../services/admin/catalogs/auditCriteriaService";
import { hasManagementRole } from "../../utils/auditorRoleAccess";
import { useAuthenticatedSessionValue } from "../../utils/authenticatedSession";

function CriterionFinalizationWorkflow() {
  const role = useAuthenticatedSessionValue("profileRole", "");
  const roleName = useAuthenticatedSessionValue("profileRoleName", "");
  const canManage = hasManagementRole(role, roleName);
  const [criteria, setCriteria] = useState([]);
  const [selectedSequence, setSelectedSequence] = useState("");
  const [preview, setPreview] = useState(null);
  const [selectedAuditNumbers, setSelectedAuditNumbers] = useState(() => new Set());
  const [result, setResult] = useState(null);
  const [loadingCriteria, setLoadingCriteria] = useState(true);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState("");
  const selectedGroupCount = useMemo(
    () =>
      (preview?.audits ?? []).reduce(
        (count, audit) =>
          selectedAuditNumbers.has(audit.auditNumber) ? count + audit.groups.length : count,
        0,
      ),
    [preview, selectedAuditNumbers],
  );

  const eligibleCriteria = useMemo(
    () => criteria.filter((criterion) => criterion.active && criterion.validityStatus === "V"),
    [criteria],
  );

  useEffect(() => {
    if (!canManage) return undefined;

    let active = true;
    getAuditCriteria()
      .then((items) => {
        if (active) setCriteria(items);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoadingCriteria(false);
      });

    return () => {
      active = false;
    };
  }, [canManage]);

  if (!canManage) return null;

  function close() {
    if (executing) return;
    if (window.opener) window.close();
    else window.location.assign("/");
  }

  async function loadPreview() {
    if (!selectedSequence) return;
    setLoadingPreview(true);
    setError("");
    setResult(null);
    setSelectedAuditNumbers(new Set());
    try {
      setPreview(await previewCriterionFinalization(selectedSequence));
    } catch (previewError) {
      setError(previewError.message);
      setPreview(null);
    } finally {
      setLoadingPreview(false);
    }
  }

  async function execute() {
    if (!selectedSequence || selectedGroupCount === 0) return;
    setExecuting(true);
    setError("");
    try {
      const execution = await executeCriterionFinalization(
        selectedSequence,
        Array.from(selectedAuditNumbers),
      );
      setResult(execution);
      if (execution.successCount > 0 && window.opener && !window.opener.closed) {
        window.opener.postMessage(
          { type: "audit-criteria-finalization-completed" },
          window.location.origin,
        );
      }
    } catch (executionError) {
      setError(executionError.message);
    } finally {
      setExecuting(false);
    }
  }

  function toggleAuditSelection(auditNumber) {
    setSelectedAuditNumbers((current) => {
      const next = new Set(current);
      if (next.has(auditNumber)) next.delete(auditNumber);
      else next.add(auditNumber);
      return next;
    });
  }

  function toggleAllAudits() {
    const audits = preview?.audits ?? [];
    const allSelected = audits.length > 0 && selectedAuditNumbers.size === audits.length;
    setSelectedAuditNumbers(
      allSelected ? new Set() : new Set(audits.map((audit) => audit.auditNumber)),
    );
  }

  function returnToCriteriaSelection() {
    setPreview(null);
    setSelectedAuditNumbers(new Set());
    setResult(null);
    setError("");
  }

  const completed = Boolean(result);
  return (
    <AppDialog
      title={completed ? "Resultado da finalização" : "Finalizar análise por critério"}
      className={`manager-criterion-finalization-dialog${
        completed ? " is-completed" : ""
      } is-standalone`}
      backdropClassName="manager-criterion-finalization-standalone-backdrop"
      onClose={close}
      footer={
        completed ? (
          <button type="button" onClick={close}>
            Fechar
          </button>
        ) : (
          <>
            {preview && (
              <button
                type="button"
                className="button-secondary"
                onClick={returnToCriteriaSelection}
                disabled={executing}
              >
                Voltar
              </button>
            )}
            <button type="button" className="button-secondary" onClick={close} disabled={executing}>
              Cancelar
            </button>
            {!preview ? (
              <button
                type="button"
                onClick={() => void loadPreview()}
                disabled={!selectedSequence || loadingPreview || loadingCriteria}
              >
                {loadingPreview ? "Consultando..." : "Consultar análises"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void execute()}
                disabled={selectedGroupCount === 0 || executing}
              >
                {executing
                  ? "Finalizando..."
                  : `Confirmar finalização (${selectedAuditNumbers.size} auditoria${selectedAuditNumbers.size === 1 ? "" : "s"})`}
              </button>
            )}
          </>
        )
      }
    >
      {loadingCriteria ? (
        <p role="status">Carregando critérios vigentes...</p>
      ) : (
        !preview && (
          <label className="manager-criterion-select">
            Critério vigente
            <select
              value={selectedSequence}
              onChange={(event) => {
                setSelectedSequence(event.target.value);
                setPreview(null);
                setSelectedAuditNumbers(new Set());
              }}
            >
              <option value="">Selecione</option>
              {eligibleCriteria.map((criterion) => (
                <option key={criterion.sequence} value={criterion.sequence}>
                  {criterion.name}
                </option>
              ))}
            </select>
          </label>
        )
      )}
      {!loadingCriteria && eligibleCriteria.length === 0 && !preview && (
        <p>Não há critérios ativos dentro da vigência para aplicar.</p>
      )}
      {preview && !result && (
        <div className="manager-criterion-preview">
          <p>
            Foram encontradas <strong>{preview.auditCount} auditorias</strong> para este critério.
          </p>
          {preview.audits.length > 0 ? (
            <>
              <div className="manager-criterion-selection-bar">
                <label>
                  <input
                    type="checkbox"
                    checked={selectedAuditNumbers.size === preview.audits.length}
                    onChange={toggleAllAudits}
                    aria-label="Selecionar todas as auditorias"
                  />
                  Selecionar todas
                </label>
                <span>
                  Auditorias selecionadas: {selectedAuditNumbers.size} de {preview.auditCount}
                </span>
              </div>
              <ManagerCriterionAuditTable
                key={selectedSequence}
                audits={preview.audits}
                criterionType={preview.audits[0]?.criterionType}
                valueType={preview.audits[0]?.valueType}
                selectedAuditNumbers={selectedAuditNumbers}
                onAuditSelectionToggle={toggleAuditSelection}
              />
              <p className="manager-criterion-selection-note">
                A confirmação finaliza as auditorias selecionadas.
              </p>
            </>
          ) : (
            <p>Nenhuma auditoria atende a este critério.</p>
          )}
        </div>
      )}
      {result && (
        <div className="manager-criterion-result" role="status">
          <p className="manager-criterion-result-summary">
            <strong>Finalização concluída</strong>
            <span>
              {result.successCount} grupo(s) finalizado(s) · {result.failureCount} falha(s)
            </span>
          </p>
          <ul aria-label="Resultado por grupo">
            {result.results.map((item) => (
              <li
                key={`${item.auditNumber}:${item.groupHistorySequence ?? item.groupNumber}`}
                className={item.success ? "is-success" : "is-failure"}
              >
                <div className="manager-criterion-result-target">
                  <strong>Auditoria nº {item.auditNumber}</strong>
                  <span>{item.groupName}</span>
                  {!item.success && <small>{item.message}</small>}
                </div>
                <span className="manager-criterion-result-status">
                  {item.success ? "Finalizado" : "Falha"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {error && (
        <p className="manager-criterion-error" role="alert">
          {error}
        </p>
      )}
    </AppDialog>
  );
}

export default CriterionFinalizationWorkflow;
