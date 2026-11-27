import { useNavigate } from "react-router-dom";

import AuditReadOnlyMessage from "../../auditReadOnly/AuditReadOnlyMessage";
import { useAuditAnalysisTimingContext } from "../analysisTiming/useAuditAnalysisTimingContext";
import "./AuditDetailHeader.css";

function AuditDetailHeader({
  auditNumber,
  returnPath = "/",
  isReadOnly = false,
  status,
  statusCode,
  isFinalized = false,
  requiresStartConfirmation = false,
  isResponsible = false,
  message,
  canReleaseAudit = false,
  onReleaseAudit,
  canAssumeAudit = false,
  onAssumeAudit,
  canUndoFinalizeAudit = false,
  onUndoFinalizeAudit,
  canSendToAnotherGroup = false,
  onSendToAnotherGroup,
  canReturnToNursing = false,
  onReturnToNursing,
}) {
  const navigate = useNavigate();
  const { currentGroup } = useAuditAnalysisTimingContext();
  const stageStatus = getAuditStageStatus({
    currentGroup,
    status,
    statusCode,
    isFinalized,
    requiresStartConfirmation,
    isResponsible,
  });

  return (
    <div className="page-header audit-detail-header">
      <div className="audit-detail-header-left">
        <button type="button" onClick={() => navigate(returnPath)}>
          ← Voltar
        </button>

        <h1>Auditoria – nº {auditNumber}</h1>
        {currentGroup && <span className="audit-detail-current-group">{currentGroup}</span>}
      </div>
      {stageStatus && (
        <span
          className={`audit-detail-stage-status audit-detail-stage-status--${stageStatus.tone}`}
          role="status"
        >
          <span className="audit-detail-stage-status__dot" aria-hidden="true" />
          {stageStatus.label}
        </span>
      )}
      <div className="audit-detail-header-actions">
        <AuditReadOnlyMessage
          isReadOnly={isReadOnly}
          status={status}
          statusCode={statusCode}
          message={message}
        />
        {canAssumeAudit && (
          <button type="button" className="audit-detail-assume-button" onClick={onAssumeAudit}>
            Assumir auditoria
          </button>
        )}
        {canUndoFinalizeAudit && (
          <button
            type="button"
            className="audit-detail-assume-button"
            onClick={onUndoFinalizeAudit}
          >
            Desfazer finalização
          </button>
        )}
        {canReturnToNursing && (
          <button type="button" className="audit-detail-assume-button" onClick={onReturnToNursing}>
            Solicitar ajuste à Enfermagem
          </button>
        )}
        {canSendToAnotherGroup && (
          <button
            type="button"
            className="audit-detail-assume-button"
            onClick={onSendToAnotherGroup}
          >
            Enviar para outro grupo
          </button>
        )}
        {canReleaseAudit && (
          <button type="button" className="audit-detail-release-button" onClick={onReleaseAudit}>
            Desvincular-se desta auditoria
          </button>
        )}
      </div>
    </div>
  );
}

function getAuditStageStatus({
  currentGroup,
  status,
  statusCode,
  isFinalized,
  requiresStartConfirmation,
  isResponsible,
}) {
  const normalizedStatus = normalizeWorkflowText(status);
  const normalizedGroup = normalizeWorkflowText(currentGroup);
  const code = String(statusCode || "")
    .trim()
    .toUpperCase();

  if (
    isFinalized ||
    ["T", "L", "AUDITORIA_TECNICA_FINALIZADA"].includes(code) ||
    ["atendimento encerrado", "liberado para fechamento", "auditoria tecnica finalizada"].includes(
      normalizedStatus,
    )
  ) {
    return { label: "Análise finalizada", tone: "finished" };
  }

  if (
    !isResponsible &&
    (requiresStartConfirmation ||
      code === "G" ||
      normalizedStatus === "aguardando auditoria" ||
      normalizedStatus === "aguardando analise")
  ) {
    return { label: "Aguardando análise", tone: "waiting" };
  }

  if (normalizedGroup.includes("enfermagem")) {
    return { label: "Em análise da Enfermagem", tone: "nursing" };
  }

  if (normalizedGroup.includes("medic")) {
    return { label: "Em análise médica", tone: "medical" };
  }

  return null;
}

function normalizeWorkflowText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("pt-BR");
}

export default AuditDetailHeader;
