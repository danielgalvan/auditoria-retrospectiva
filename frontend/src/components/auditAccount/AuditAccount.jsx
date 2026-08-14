import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import AccountHeader from "./header/AccountHeader";
import AccountTabs from "./tabs/AccountTabs";
import AccountData from "./data/AccountData";
import PendingIssues from "./pendingIssues/PendingIssues";
import AccountActions from "./actions/AccountActions";
import { getAudits } from "../../services/auditService";

import "./AuditAccount.css";

function AuditAccount() {
  const navigate = useNavigate();
  const { auditNumber } = useParams();
  const [audit, setAudit] = useState(null);

  useEffect(() => {
    async function loadAudit() {
      try {
        const audits = await getAudits();
        setAudit(audits.find((item) => String(item.number) === auditNumber) ?? null);
      } catch (error) {
        console.error("Erro ao carregar a conta:", error);
      }
    }

    loadAudit();
  }, [auditNumber]);

  return (
    <div className="audit-account">
      <AccountHeader
        auditNumber={auditNumber}
        onBack={() => navigate(`/audits/${auditNumber}`)}
      />

      <div className="audit-account-content">
        <section className="audit-account-main">
          <AccountData audit={audit} />
        </section>

        <PendingIssues />
      </div>

      <AccountActions />
      <AccountTabs />
    </div>
  );
}

export default AuditAccount;
