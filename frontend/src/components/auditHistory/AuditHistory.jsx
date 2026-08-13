import { useNavigate, useParams } from "react-router-dom";

import "./AuditHistory.css";

function AuditHistory() {
  const navigate = useNavigate();
  const { auditNumber } = useParams();

  return (
    <div className="audit-history">
      <div className="page-header audit-history-header">
        <div className="audit-history-header-left">
          <button
            className="back-button"
            type="button"
            onClick={() => navigate(`/audits/${auditNumber}`)}
          >
            ← Voltar
          </button>

          <h1>Histórico Conta – nº {auditNumber}</h1>
        </div>
      </div>
    </div>
  );
}

export default AuditHistory;