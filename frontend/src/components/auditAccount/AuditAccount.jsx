import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import AccountHeader from "./header/AccountHeader";
import AccountTabs from "./tabs/AccountTabs";
import AccountData from "./data/AccountData";
import PendingIssues from "./pendingIssues/PendingIssues";
import AccountActions from "./actions/AccountActions";
import AccountGeneral from "./general/AccountGeneral";
import AccountGuides from "./guides/AccountGuides";
import AccountProcedures from "./procedures/AccountProcedures";
import AccountPackages from "./packages/AccountPackages";
import AccountDailies from "./dailies/AccountDailies";
import AccountFees from "./fees/AccountFees";
import AccountMaterials from "./materials/AccountMaterials";
import AccountMedications from "./medications/AccountMedications";
import AccountOpme from "./opme/AccountOpme";
import AccountGases from "./gases/AccountGases";
import AccountHemotherapy from "./hemotherapy/AccountHemotherapy";
import AccountHonoraria from "./fees/AccountHonoraria";
import AccountDiscountedItems from "./discountedItems/AccountDiscountedItems";
import AccountAdvanceAudit from "./advanceAudit/AccountAdvanceAudit";
import { getAuditBillingItems, getAudits } from "../../services/auditService";

import "./AuditAccount.css";

function AuditAccount() {
  const navigate = useNavigate();
  const { auditNumber } = useParams();
  const [audit, setAudit] = useState(null);
  const [billingItems, setBillingItems] = useState([]);
  const [activeTab, setActiveTab] = useState("Conta geral");

  useEffect(() => {
    async function loadAudit() {
      try {
        const [audits, items] = await Promise.all([getAudits(), getAuditBillingItems(auditNumber)]);
        setAudit(audits.find((item) => String(item.number) === auditNumber) ?? null);
        setBillingItems(items);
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
      <AccountTabs activeTab={activeTab} onTabChange={setActiveTab} />
      {activeTab === "Conta geral" && <AccountGeneral items={billingItems} />}
      {activeTab === "Guias" && <AccountGuides audit={audit} items={billingItems} />}
      {activeTab === "Procedimentos" && <AccountProcedures audit={audit} items={billingItems} />}
      {activeTab === "Pacotes" && <AccountPackages audit={audit} items={billingItems} />}
      {activeTab === "Diárias" && <AccountDailies audit={audit} items={billingItems} />}
      {activeTab === "Taxas" && <AccountFees audit={audit} items={billingItems} />}
      {activeTab === "Materiais" && <AccountMaterials audit={audit} items={billingItems} />}
      {activeTab === "Medicamentos" && <AccountMedications audit={audit} items={billingItems} />}
      {activeTab === "OPME" && <AccountOpme audit={audit} items={billingItems} />}
      {activeTab === "Gases" && <AccountGases audit={audit} items={billingItems} />}
      {activeTab === "Proc. hemoterápicos" && <AccountHemotherapy audit={audit} items={billingItems} />}
      {activeTab === "Honorários" && <AccountHonoraria />}
      {activeTab === "Itens glosados" && <AccountDiscountedItems />}
      {activeTab === "Aud. antecipada" && <AccountAdvanceAudit />}
    </div>
  );
}

export default AuditAccount;
