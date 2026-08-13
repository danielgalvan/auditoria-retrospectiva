import { useNavigate } from "react-router-dom";

import "./AuditDetailHeader.css";

function AuditDetailHeader({ auditNumber }) {
  const navigate = useNavigate();

  return (
    <div className="page-header audit-detail-header">
      <div className="audit-detail-header-left">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/")}
        >
          ← Voltar
        </button>

        <h1>Auditoria – nº {auditNumber}</h1>
      </div>

      <div className="audit-detail-header-actions">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate(`/audits/${auditNumber}/history`)}
        >
          Histórico
        </button>

        <button
          className="back-button"
          type="button"
          onClick={() => navigate(`/audits/${auditNumber}/audit`)}
        >
          Auditar Conta
        </button>
      </div>
    </div>
  );
}

export default AuditDetailHeader;