import { useNavigate } from "react-router-dom";

import AuditReadOnlyMessage from "../../auditReadOnly/AuditReadOnlyMessage";
import "./AuditDetailHeader.css";

function AuditDetailHeader({ auditNumber, isReadOnly = false, status, statusCode, message, canReleaseAudit = false, onReleaseAudit }) {
  const navigate = useNavigate();

  return (
    <div className="page-header audit-detail-header">
      <div className="audit-detail-header-left">
        <button
          type="button"
          onClick={() => navigate("/")}
        >
          ← Voltar
        </button>

        <h1>Auditoria – nº {auditNumber}</h1>
      </div>
      <div className="audit-detail-header-actions">
        <AuditReadOnlyMessage isReadOnly={isReadOnly} status={status} statusCode={statusCode} message={message} />
        {canReleaseAudit && <button type="button" className="audit-detail-release-button" onClick={onReleaseAudit}>Desvincular-se desta auditoria</button>}
      </div>
    </div>
  );
}

export default AuditDetailHeader;
