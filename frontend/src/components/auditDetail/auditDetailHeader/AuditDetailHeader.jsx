import { useNavigate } from "react-router-dom";

import AuditReadOnlyMessage from "../../auditReadOnly/AuditReadOnlyMessage";
import { useAuditAnalysisTimingContext } from "../analysisTiming/useAuditAnalysisTimingContext";
import "./AuditDetailHeader.css";

function AuditDetailHeader({
  auditNumber,
  isReadOnly = false,
  status,
  statusCode,
  message,
  canReleaseAudit = false,
  onReleaseAudit,
  canAssumeAudit = false,
  onAssumeAudit,
  canUndoFinalizeAudit = false,
  onUndoFinalizeAudit,
  canSendToAnotherGroup = false,
  onSendToAnotherGroup,
  canViewAccessData = false,
  onOpenAccessData,
}) {
  const navigate = useNavigate();
  const { currentGroup } = useAuditAnalysisTimingContext();

  return (
    <div className="page-header audit-detail-header">
      <div className="audit-detail-header-left">
        <button type="button" onClick={() => navigate("/")}>
          ← Voltar
        </button>

        <h1>Auditoria – nº {auditNumber}</h1>
        {currentGroup && <span className="audit-detail-current-group">{currentGroup}</span>}
      </div>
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
        {canViewAccessData && (
          <button type="button" className="audit-detail-assume-button" onClick={onOpenAccessData}>
            Visualizar Dados de Acesso
          </button>
        )}
      </div>
    </div>
  );
}

export default AuditDetailHeader;
