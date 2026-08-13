import { useNavigate, useParams } from "react-router-dom";

import "./AuditDetail.css";

function AuditDetail() {
  const navigate = useNavigate();
  const { auditNumber } = useParams();

  return (
    <div className="audit-detail">
      <div className="page-header audit-detail-header">
        <button
          className="back-button"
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

export default AuditDetail;
