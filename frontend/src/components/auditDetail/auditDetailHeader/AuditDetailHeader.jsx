import { useNavigate } from "react-router-dom";
import { useState } from "react";

import AuditMessages from "../messages/AuditMessages";
import "./AuditDetailHeader.css";

function AuditDetailHeader({ auditNumber }) {
  const navigate = useNavigate();
  const [showMessages, setShowMessages] = useState(false);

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
        <button
          type="button"
          title="Relatório de intercâmbio"
          onClick={() => navigate(`/audits/${auditNumber}/interchange-report`)}
        >
          Relatório
        </button>

        <button
          type="button"
          onClick={() => setShowMessages(true)}
        >
          Mensagens
        </button>

        <button
          type="button"
          onClick={() => navigate(`/audits/${auditNumber}/history`)}
        >
          Histórico
        </button>

        <button
          type="button"
          onClick={() => navigate(`/audits/${auditNumber}/audit`)}
        >
          Auditar Conta
        </button>
      </div>
      {showMessages && <AuditMessages auditNumber={auditNumber} onClose={() => setShowMessages(false)} />}
    </div>
  );
}

export default AuditDetailHeader;
