import { useNavigate } from "react-router-dom";

import "./AuditDetailHeader.css";

function AuditDetailHeader({ auditNumber }) {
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
    </div>
  );
}

export default AuditDetailHeader;
