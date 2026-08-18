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
import { getAudits } from "../../services/auditsService";
import { getAuditBillingItems } from "../../services/billingItemsService";
import { getAccountTabsData } from "../../services/accountTabsService";

import "./AuditAccount.css";

function AuditAccount() {
  const navigate = useNavigate();
  const { auditNumber } = useParams();
  const [audit, setAudit] = useState(null);
  const [billingItems, setBillingItems] = useState([]);
  const [accountTabsData, setAccountTabsData] = useState(null);
  const [activeTab, setActiveTab] = useState("Conta geral");
  const [isTotalDiscounted, setIsTotalDiscounted] = useState(false);
  const [totalDiscountDetails, setTotalDiscountDetails] = useState(null);
  const tabItems = (tabKey) =>
    normalizeTabItems(
      accountTabsData?.tabs?.[tabKey]?.items,
      billingItems,
      isTotalDiscounted,
    );

  useEffect(() => {
    async function loadAudit() {
      try {
        const [audits, items, tabsData] = await Promise.all([
          getAudits(),
          getAuditBillingItems(auditNumber),
          getAccountTabsData(auditNumber),
        ]);
        setAudit(audits.find((item) => String(item.number) === auditNumber) ?? null);
        setBillingItems(items);
        setAccountTabsData(tabsData);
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

        <PendingIssues audit={audit} />
      </div>

      <AccountActions
        isTotalDiscounted={isTotalDiscounted}
        totalDiscountDetails={totalDiscountDetails}
        onApplyTotalDiscount={(details) => {
          setTotalDiscountDetails(details);
          setIsTotalDiscounted(true);
        }}
        onRevertTotalDiscount={() => {
          setTotalDiscountDetails(null);
          setIsTotalDiscounted(false);
        }}
      />

      <AccountTabs
        activeTab={activeTab}
        onTabChange={setActiveTab}
        hasData={Boolean(accountTabsData)}
      />

      <div className="audit-account-tab-content">
        {activeTab === "Conta geral" && <AccountGeneral items={tabItems("general")} />}
        {activeTab === "Guias" && <AccountGuides audit={audit} items={tabItems("guides")} />}
        {activeTab === "Procedimentos" && <AccountProcedures audit={audit} items={tabItems("procedures")} />}
        {activeTab === "Pacotes" && <AccountPackages audit={audit} items={tabItems("packages")} />}
        {activeTab === "Diárias" && <AccountDailies audit={audit} items={tabItems("dailies")} />}
        {activeTab === "Taxas" && <AccountFees audit={audit} items={tabItems("fees")} />}
        {activeTab === "Materiais" && <AccountMaterials audit={audit} items={tabItems("materials")} />}
        {activeTab === "Medicamentos" && <AccountMedications audit={audit} items={tabItems("medications")} />}
        {activeTab === "OPME" && <AccountOpme audit={audit} items={tabItems("opme")} />}
        {activeTab === "Gases" && <AccountGases audit={audit} items={tabItems("gases")} />}
        {activeTab === "Proc. hemoterápicos" && <AccountHemotherapy audit={audit} items={tabItems("hemotherapy")} />}
        {activeTab === "Honorários" && <AccountHonoraria audit={audit} items={tabItems("honoraria")} />}
        {activeTab === "Itens glosados" && <AccountDiscountedItems items={tabItems("discountedItems")} />}
        {activeTab === "Aud. antecipada" && <AccountAdvanceAudit items={tabItems("advanceAudit")} />}
      </div>
    </div>
  );
}

export default AuditAccount;

function normalizeTabItems(tabItemsData, fallbackItems, isTotalDiscounted) {
  if (!tabItemsData) return fallbackItems;

  return tabItemsData.map((item) => ({
    number: item.code,
    type: item.description,
    date: item.date,
    startTime: item.startTime || "08:00",
    endTime: item.endTime || "—",
    startDateTime: item.startDateTime || `${item.date} ${item.startTime || "08:00"}`,
    endDateTime: item.endDateTime || `${item.date} ${item.endTime || "—"}`,
    table: item.table || "TUSS",
    unit: item.unit || "UN",
    port: item.port || "—",
    urgency: item.urgency || "Não",
    admissionType: item.admissionType || "Clínica",
    network: item.network || "Credenciada",
    currentValue: formatCurrency(item.totalValue),
    auditedValue: formatCurrency(
      isTotalDiscounted ? item.totalValue : item.discountValue,
    ),
    discountedItemQuantity: isTotalDiscounted
      ? item.billedQuantity
      : item.discountedItemQuantity ?? 0,
    unitValue: formatCurrency(item.unitValue),
    authorizedQuantity: item.authorizedQuantity,
    billedQuantity: item.billedQuantity,
    contractedQuantity: item.contractedQuantity,
    finalQuantity: isTotalDiscounted ? 0 : item.finalQuantity,
    guideNumber: item.guideNumber,
  }));
}

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value || 0);
}
