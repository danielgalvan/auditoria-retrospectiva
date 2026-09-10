import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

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
import { getAuditBillingItems } from "../../services/billingItemsService";
import { getBeneficiaryData } from "../../services/beneficiaryDataService";
import { getBillingBatchData } from "../../services/billingBatchDataService";
import { getAccountCid } from "../../services/accountCidService";
import { formatCurrency, parseCurrency } from "../../utils/currency";

import "./AuditAccount.css";

function AuditAccount() {
  const navigate = useNavigate();
  const location = useLocation();
  const { auditNumber } = useParams();
  const [accountNumber, setAccountNumber] = useState(location.state?.accountNumber || null);
  const [audit, setAudit] = useState(null);
  const [billingItems, setBillingItems] = useState([]);
  const [billingGuideItems, setBillingGuideItems] = useState([]);
  const [billingHeader, setBillingHeader] = useState({});
  const [activeTab, setActiveTab] = useState("Conta geral");
  const [isTotalDiscounted, setIsTotalDiscounted] = useState(false);
  const [totalDiscountDetails, setTotalDiscountDetails] = useState(null);
  const [itemDiscounts, setItemDiscounts] = useState({});
  const [selectedDiscountItem, setSelectedDiscountItem] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const tabItems = () => billingItems.filter(
    (item) => String(item.number) === String(accountNumber),
  );
  const detailItemsByExpenseType = (expenseType) => {
    const headersByGuide = new Map(
      tabItems().map((item) => [String(item.guideNumber), item]),
    );
    return billingGuideItems
      .filter(
        (item) => headersByGuide.has(String(item.guideNumber))
          && item.expenseType === expenseType,
      )
      .map((item) => {
        const guide = headersByGuide.get(String(item.guideNumber));
        return {
          ...item,
          guideLabel: guide.type,
          guideStatus: guide.guideStatus,
          admissionType: billingHeader.admissionType || "",
          billingType: billingHeader.billingType || "",
        };
      });
  };
  const guideNumber = location.state?.guideNumber
    || billingItems.find((item) => String(item.number) === String(accountNumber))?.guideNumber
    || null;
  const protocolNumber = location.state?.protocolNumber
    || billingItems.find((item) => String(item.number) === String(accountNumber))?.protocolNumber
    || null;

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
    let active = true;
    async function loadAudit() {
      try {
        const selectedAudit = location.state?.audit
          || JSON.parse(sessionStorage.getItem("selectedAudit") || "null");
        if (!selectedAudit || String(selectedAudit.nrSeqAnalise) !== auditNumber) {
          if (active) setAudit(null);
          return;
        }

        const [itemsResponse, beneficiaryData, billingBatchData] = await Promise.all([
          getAuditBillingItems(auditNumber),
          getBeneficiaryData(auditNumber, selectedAudit.nrIdTransacao),
          getBillingBatchData(auditNumber, selectedAudit.nrIdTransacao),
        ]);
        const selectedAccountNumber = location.state?.accountNumber || accountNumber || itemsResponse.items[0]?.number;
        const accountCid = selectedAccountNumber
          ? await getAccountCid(auditNumber, selectedAccountNumber).catch(() => null)
          : null;
        if (!active) return;
        setAccountNumber(selectedAccountNumber || null);
        setAudit({
          ...selectedAudit,
          batch: billingBatchData.batchNumber || selectedAudit.batch,
          lotCreationDate: billingBatchData.billingDate || selectedAudit.receivedDate,
          provider: billingBatchData.provider !== "N/A"
            ? billingBatchData.provider
            : selectedAudit.provider,
          beneficiary: beneficiaryData.beneficiary,
          codBeneficiario: beneficiaryData.codBeneficiario,
          cid: accountCid?.display || "Informar Valor",
          auditedCid: accountCid?.auditedCid || "",
        });
        setBillingItems(itemsResponse.items);
        setBillingGuideItems(itemsResponse.guideItems || []);
        setBillingHeader(itemsResponse.header || {});
      } catch (error) {
        console.error("Erro ao carregar a conta:", error);
      } finally {
        if (active) setIsRefreshing(false);
      }
    }
    loadAudit();
    return () => { active = false; };
  }, [accountNumber, auditNumber, location.state, refreshKey]);

  function refreshAudit() {
    setIsRefreshing(true);
    setRefreshKey((current) => current + 1);
  }

  return (
    <div className="audit-account">
      <AccountHeader
        auditNumber={auditNumber}
        accountNumber={accountNumber}
        guideNumber={guideNumber}
        protocolNumber={protocolNumber}
        isRefreshing={isRefreshing}
        onRefresh={refreshAudit}
        onBack={() => navigate(`/audits/${auditNumber}`)}
      />

      <div className="audit-account-content">
        <section className="audit-account-main">
          <AccountData audit={audit} accountNumber={accountNumber} />
        </section>

        <PendingIssues auditNumber={auditNumber} accountNumber={accountNumber} />
      </div>

      <AccountActions
        auditNumber={auditNumber}
        accountNumber={accountNumber}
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
      />

      <div className="audit-account-tab-content">
        {activeTab === "Conta geral" && (
          <AccountGeneral
            items={tabItems("general").map((item) => ({
              ...item,
              guideItems: billingGuideItems.filter(
                (guideItem) => String(guideItem.guideNumber) === String(item.guideNumber),
              ),
            }))}
            isTotalDiscounted={isTotalDiscounted}
            onDiscountItem={handleItemAction}
          />
        )}
        {activeTab === "Guias" && <AccountGuides items={tabItems("guides")} />}
        {activeTab === "Procedimentos" && <AccountProcedures audit={audit} items={tabItems("procedures")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} />}
        {activeTab === "Pacotes" && <AccountPackages audit={audit} items={tabItems("packages")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} />}
        {activeTab === "Diárias" && <AccountDailies audit={audit} items={detailItemsByExpenseType("3")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} />}
        {activeTab === "Taxas" && <AccountFees audit={audit} items={detailItemsByExpenseType("2")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} />}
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
