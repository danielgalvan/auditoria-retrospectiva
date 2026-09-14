import { useNavigate } from "react-router-dom";

import AuditReadOnlyMessage from "../../auditReadOnly/AuditReadOnlyMessage";
import "./AuditDetailHeader.css";

function AuditDetailHeader({ auditNumber, isReadOnly = false }) {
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
      <AuditReadOnlyMessage isReadOnly={isReadOnly} />
    </div>
  );
}

export default AuditDetailHeader;
