import { useMemo, useState } from "react";

import AppDialog from "../dialog/AppDialog";
import "../shared/StandardButton.css";
import {
  executeCriterionFinalization,
  getAuditCriteria,
  previewCriterionFinalization,
} from "../../services/admin/catalogs/auditCriteriaService";
import { hasManagementRole } from "../../utils/auditorRoleAccess";
import { useAuthenticatedSessionValue } from "../../utils/authenticatedSession";

function ManagerCriterionFinalization({ onCompleted = () => {} }) {
  const role = useAuthenticatedSessionValue("profileRole", "");
  const roleName = useAuthenticatedSessionValue("profileRoleName", "");
  const canManage = hasManagementRole(role, roleName);
  const [open, setOpen] = useState(false);
  const [criteria, setCriteria] = useState([]);
  const [selectedSequence, setSelectedSequence] = useState("");
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [loadingCriteria, setLoadingCriteria] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState("");

  const eligibleCriteria = useMemo(
    () => criteria.filter((criterion) => criterion.active && criterion.validityStatus === "V"),
    [criteria],
  );

  function openDialog() {
    setOpen(true);
    setLoadingCriteria(true);
    setError("");
    getAuditCriteria()
      .then(setCriteria)
      .catch((loadError) => setError(loadError.message))
      .finally(() => setLoadingCriteria(false));
  }

  if (!canManage) return null;

  function close() {
    if (executing) return;
    const shouldRefreshAuditList = Boolean(result?.successCount);
    setOpen(false);
    setPreview(null);
    setResult(null);
    setSelectedSequence("");
    setError("");
    if (shouldRefreshAuditList) onCompleted();
  }

  async function loadPreview() {
    if (!selectedSequence) return;
    setLoadingPreview(true);
    setError("");
    setResult(null);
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
    if (!selectedSequence || !preview?.groupCount) return;
    setExecuting(true);
    setError("");
    try {
      const execution = await executeCriterionFinalization(selectedSequence);
      setResult(execution);
    } catch (executionError) {
      setError(executionError.message);
    } finally {
      setExecuting(false);
    }
  }

  const completed = Boolean(result);
  return (
    <>
      <button type="button" className="standard-button" onClick={openDialog}>
        Finalizar por critério
      </button>
      {open && (
        <AppDialog
          title="Finalizar análise por critério"
          className="manager-criterion-finalization-dialog"
          onClose={close}
          footer={
            completed ? (
              <button type="button" onClick={close}>
                Fechar
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="button-secondary"
                  onClick={close}
                  disabled={executing}
                >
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
                    disabled={!preview.groupCount || executing}
                  >
                    {executing
                      ? "Finalizando..."
                      : `Confirmar finalização (${preview.groupCount} grupos)`}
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
                Foram encontradas <strong>{preview.auditCount} análises</strong> e{" "}
                <strong>{preview.groupCount} grupos técnicos pendentes</strong>.
              </p>
              <p>
                A confirmação finaliza cada grupo técnico ainda não finalizado. Grupos fora das
                classificações configuradas não serão alterados.
              </p>
              {preview.audits.length > 0 ? (
                <ul aria-label="Análises e grupos que serão finalizados">
                  {preview.audits.map((audit) => (
                    <li key={audit.auditNumber}>
                      <strong>Auditoria nº {audit.auditNumber}</strong>
                      <span>{audit.groups.map((group) => group.groupName).join(" · ")}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Nenhuma análise possui grupo técnico pendente para finalizar.</p>
              )}
            </div>
          )}
          {result && (
            <div className="manager-criterion-result" role="status">
              <p>
                <strong>{result.successCount}</strong> grupo(s) finalizado(s);{" "}
                <strong>{result.failureCount}</strong> falha(s).
              </p>
              {result.results.filter((item) => !item.success).length > 0 && (
                <ul aria-label="Grupos que não foram finalizados">
                  {result.results
                    .filter((item) => !item.success)
                    .map((item) => (
                      <li key={`${item.auditNumber}:${item.groupNumber}`}>
                        Auditoria {item.auditNumber} · {item.groupName}: {item.message}
                      </li>
                    ))}
                </ul>
              )}
            </div>
          )}
          {error && (
            <p className="manager-criterion-error" role="alert">
              {error}
            </p>
          )}
        </AppDialog>
      )}
    </>
  );
}

export default ManagerCriterionFinalization;
