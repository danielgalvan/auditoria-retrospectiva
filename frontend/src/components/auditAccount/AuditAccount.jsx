import { useNavigate, useParams } from "react-router-dom";

import "./AuditAccount.css";

function AuditAccount() {
  const navigate = useNavigate();
  const { auditNumber } = useParams();

  return (
    <div className="audit-account">
      <div className="page-header audit-account-header">
        <div className="audit-account-header-left">
          <button
            className="back-button"
            type="button"
            onClick={() => navigate(`/audits/${auditNumber}`)}
          >
            ← Voltar
          </button>

          <h1>Auditar Conta – nº {auditNumber}</h1>
        </div>
      </div>
    </div>
  );
}

export default AuditAccount;