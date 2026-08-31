import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import AccountHeader from "./header/AccountHeader";
import AccountTabs from "./tabs/AccountTabs";
import AccountData from "./data/AccountData";
import PendingIssues from "./pendingIssues/PendingIssues";
import AccountActions from "./actions/AccountActions";
import ItemDiscountDialog from "./actions/ItemDiscountDialog";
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
  const [itemDiscounts, setItemDiscounts] = useState({});
  const [selectedDiscountItem, setSelectedDiscountItem] = useState(null);
  const tabItems = (tabKey) =>
    normalizeTabItems(
      accountTabsData?.tabs?.[tabKey]?.items,
      billingItems,
      isTotalDiscounted,
      itemDiscounts,
    );

  function handleItemDiscount({ discountedQuantity, ...details }) {
    const previous = itemDiscounts[selectedDiscountItem.id];
    const historyEntry = {
      action: "Glosa aplicada/ajustada",
      date: new Date().toLocaleString("pt-BR"),
      quantity: discountedQuantity,
      value: formatCurrency(
        discountedQuantity * parseCurrency(selectedDiscountItem.unitValue),
      ),
      ...details,
    };

    setItemDiscounts((current) => ({
      ...current,
      [selectedDiscountItem.id]: {
        ...details,
        discountedQuantity,
        history: [...(previous?.history || []), historyEntry],
      },
    }));
    setSelectedDiscountItem(null);
  }

  function handleItemAction(item) {
    if (item.revertDiscount) {
      setItemDiscounts((current) => {
        const next = { ...current };
        const previous = next[item.id];
        next[item.id] = {
          ...previous,
          discountedQuantity: 0,
          history: [
            ...(previous?.history || []),
            {
              action: "Glosa revertida",
              date: new Date().toLocaleString("pt-BR"),
              quantity: 0,
              value: formatCurrency(0),
              reasonDescription: previous?.reasonDescription,
              notes: previous?.notes,
            },
          ],
        };
        return next;
      });
      return;
    }

    setSelectedDiscountItem(item);
  }

  useEffect(() => {
    async function loadAudit() {
      try {
        const [audits, itemsResponse, tabsData] = await Promise.all([
          getAudits(),
          getAuditBillingItems(auditNumber),
          getAccountTabsData(auditNumber),
        ]);
        setAudit(audits.find((item) => String(item.nrSeqAnalise) === auditNumber) ?? null);
        setBillingItems(itemsResponse.items);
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
        {activeTab === "Conta geral" && <AccountGeneral items={tabItems("general")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} />}
        {activeTab === "Guias" && <AccountGuides audit={audit} items={tabItems("guides")} />}
        {activeTab === "Procedimentos" && <AccountProcedures audit={audit} items={tabItems("procedures")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} />}
        {activeTab === "Pacotes" && <AccountPackages audit={audit} items={tabItems("packages")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} />}
        {activeTab === "Diárias" && <AccountDailies audit={audit} items={tabItems("dailies")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} />}
        {activeTab === "Taxas" && <AccountFees audit={audit} items={tabItems("fees")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} />}
        {activeTab === "Materiais" && <AccountMaterials audit={audit} items={tabItems("materials")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} />}
        {activeTab === "Medicamentos" && <AccountMedications audit={audit} items={tabItems("medications")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} />}
        {activeTab === "OPME" && <AccountOpme audit={audit} items={tabItems("opme")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} />}
        {activeTab === "Gases" && <AccountGases audit={audit} items={tabItems("gases")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} />}
        {activeTab === "Proc. hemoterápicos" && <AccountHemotherapy audit={audit} items={tabItems("hemotherapy")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} />}
        {activeTab === "Honorários" && <AccountHonoraria audit={audit} items={tabItems("honoraria")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} />}
        {activeTab === "Itens glosados" && <AccountDiscountedItems items={tabItems("discountedItems")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} />}
        {activeTab === "Aud. antecipada" && <AccountAdvanceAudit items={tabItems("advanceAudit")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} />}
      </div>

      {selectedDiscountItem && (
        <ItemDiscountDialog
          key={selectedDiscountItem.id}
          item={selectedDiscountItem}
          onClose={() => setSelectedDiscountItem(null)}
          onConfirm={handleItemDiscount}
        />
      )}
    </div>
  );
}

export default AuditAccount;

function normalizeTabItems(tabItemsData, fallbackItems, isTotalDiscounted, itemDiscounts) {
  if (!tabItemsData) return fallbackItems;

  return tabItemsData.map((item) => {
    const id = `${item.category}-${item.guideNumber}-${item.code}`;
    const itemDiscount = itemDiscounts[id];
    const billedQuantity = item.billedQuantity;
    const discountedItemQuantity = isTotalDiscounted
      ? billedQuantity
      : itemDiscount?.discountedQuantity ?? item.discountedItemQuantity ?? 0;
    const discountValue = isTotalDiscounted
      ? item.totalValue
      : itemDiscount
        ? item.unitValue * discountedItemQuantity
        : item.discountValue;

    return {
    id,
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
    auditedValue: formatCurrency(discountValue),
    discountedItemQuantity,
    discountHistory: itemDiscount?.history ?? [],
    discountReason: itemDiscount?.reason ?? "",
    discountNotes: itemDiscount?.notes ?? "",
    unitValue: formatCurrency(item.unitValue),
    authorizedQuantity: item.authorizedQuantity,
    billedQuantity,
    contractedQuantity: item.contractedQuantity,
    finalQuantity: billedQuantity - discountedItemQuantity,
    guideNumber: item.guideNumber,
    };
  });
}

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value || 0);
}

function parseCurrency(value) {
  return Number(String(value).replace(/[^0-9,-]/g, "").replace(".", "").replace(",", ".")) || 0;
}
