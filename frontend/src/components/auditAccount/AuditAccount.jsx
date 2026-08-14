import { useNavigate, useParams } from "react-router-dom";

import AccountHeader from "./header/AccountHeader";

import "./AuditAccount.css";

function AuditAccount() {
  const navigate = useNavigate();
  const { auditNumber } = useParams();

  return (
    <div className="audit-account">
      <AccountHeader
        auditNumber={auditNumber}
        onBack={() => navigate(`/audits/${auditNumber}`)}
      />
    </div>
  );
}

export default AuditAccount;