import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import AccountHeader from "./header/AccountHeader";
import AccountTabs from "./tabs/AccountTabs";
import AccountData from "./data/AccountData";
import PendingIssues from "./pendingIssues/PendingIssues";
import AccountActions from "./actions/AccountActions";
import ItemDiscountDialog from "./actions/ItemDiscountDialog";
import { getAuditBillingItems } from "../../services/billingItemsService";
import { getBeneficiaryData } from "../../services/beneficiaryDataService";
import { getAccountCid } from "../../services/accountCidService";
import { resolveSelectedAudit } from "../../services/auditSelectionService";
import { useAuditEditability } from "../../hooks/useAuditEditability";
import {
  cacheAuditBillingItems,
  getCachedAuditBillingItems,
} from "../../services/auditBillingItemsCache";
import { formatCurrency, parseCurrency } from "../../utils/currency";
import { applyItemDiscounts } from "../../utils/itemDiscounts";
import { getBillingItemAnalysisStatus } from "../auditDetail/billingItems/billingItemAnalysisStatus";

import "./AuditAccount.css";

const AccountGeneral = lazy(() => import("./general/AccountGeneral"));
const AccountGuides = lazy(() => import("./guides/AccountGuides"));
const AccountProcedures = lazy(() => import("./procedures/AccountProcedures"));
const AccountPackages = lazy(() => import("./packages/AccountPackages"));
const AccountDailies = lazy(() => import("./dailies/AccountDailies"));
const AccountFees = lazy(() => import("./fees/AccountFees"));
const AccountMaterials = lazy(() => import("./materials/AccountMaterials"));
const AccountMedications = lazy(() => import("./medications/AccountMedications"));
const AccountOpme = lazy(() => import("./opme/AccountOpme"));
const AccountGases = lazy(() => import("./gases/AccountGases"));
const AccountHemotherapy = lazy(() => import("./hemotherapy/AccountHemotherapy"));
const AccountHonoraria = lazy(() => import("./fees/AccountHonoraria"));
const AccountDiscountedItems = lazy(() => import("./discountedItems/AccountDiscountedItems"));
const AccountAdvanceAudit = lazy(() => import("./advanceAudit/AccountAdvanceAudit"));

function AuditAccount() {
  const navigate = useNavigate();
  const location = useLocation();
  const { auditNumber } = useParams();
  const [accountNumber, setAccountNumber] = useState(location.state?.accountNumber || null);
  const [audit, setAudit] = useState(null);
  const [billingItems, setBillingItems] = useState([]);
  const [billingGeneralItems, setBillingGeneralItems] = useState([]);
  const [billingHeader, setBillingHeader] = useState({});
  const [billingTransactionId, setBillingTransactionId] = useState(null);
  const [activeTab, setActiveTab] = useState("Conta geral");
  const [isTotalDiscounted, setIsTotalDiscounted] = useState(false);
  const [totalDiscountDetails, setTotalDiscountDetails] = useState(null);
  const [itemDiscounts, setItemDiscounts] = useState({});
  const [selectedDiscountItem, setSelectedDiscountItem] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loadError, setLoadError] = useState("");
  const { isReadOnly } = useAuditEditability(auditNumber);
  const effectiveBillingGeneralItems = useMemo(
    () => applyItemDiscounts(billingGeneralItems, itemDiscounts),
    [billingGeneralItems, itemDiscounts],
  );
  const selectedAccountItems = () => billingItems.filter(
    (item) => String(item.number) === String(accountNumber),
  );
  const generalItemsByExpenseType = (
    expenseType,
    {
      requiresMaterialAccount = false,
      requiresProcedureAccount = false,
      procedureType,
    } = {},
  ) => {
    const headersByGuide = billingItems.reduce((headers, item) => {
      const guideKey = String(item.guideNumber);
      if (!headers.has(guideKey)) headers.set(guideKey, item);
      return headers;
    }, new Map());

    return effectiveBillingGeneralItems
      .filter(
        (item) => item.expenseType === expenseType
          && (requiresMaterialAccount
            ? Boolean(item.materialAccountId)
            : !item.materialAccountId)
          && (!requiresProcedureAccount
            || (Boolean(item.procedureAccountId) && !item.procedureParticipantId))
          && (!procedureType || item.procedureType === procedureType),
      )
      .map((item) => {
        const guide = headersByGuide.get(String(item.guideNumber));
        return {
          ...item,
          groupLabel: "Guia",
          guideNumber: item.guideNumber || "Não informada",
          guideLabel: guide?.type || item.type || "Tipo de guia não informado",
          guideStatus: guide?.guideStatus
            || getBillingItemAnalysisStatus(guide?.status)?.label
            || "Status não informado",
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
    if (isReadOnly) return;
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
    if (isReadOnly) return;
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
    const abortController = new AbortController();
    async function loadAudit() {
      setLoadError("");
      try {
        const selectedAudit = await resolveSelectedAudit(auditNumber, location.state?.audit);
        if (!selectedAudit) {
          if (active) setAudit(null);
          return;
        }

        const cachedBillingItems = refreshKey === 0
          ? getCachedAuditBillingItems(auditNumber)
          : null;
        const [itemsResponse, beneficiaryData] = await Promise.all([
          cachedBillingItems?.includesGeneralItems
            ? Promise.resolve(cachedBillingItems)
            : getAuditBillingItems(auditNumber, {
              signal: abortController.signal,
              includeGeneralItems: true,
              transactionId: cachedBillingItems?.transactionId,
            }).then((response) => {
              cacheAuditBillingItems(auditNumber, response);
              return response;
          }),
          getBeneficiaryData(auditNumber, selectedAudit.nrIdTransacao, { signal: abortController.signal }),
        ]);
        const selectedAccountNumber = location.state?.accountNumber || accountNumber || itemsResponse.items[0]?.number;
        const selectedBillingItem = itemsResponse.items.find(
          (item) => String(item.number) === String(selectedAccountNumber),
        );
        const accountCid = selectedAccountNumber
          ? await getAccountCid(auditNumber, selectedAccountNumber, { signal: abortController.signal }).catch(() => null)
          : null;
        if (!active) return;
        setAccountNumber(selectedAccountNumber || null);
        setAudit({
          ...selectedAudit,
          batch: selectedBillingItem?.batch || "",
          type: selectedBillingItem?.type || "",
          lotCreationDate: selectedBillingItem?.lotCreationDate || "",
          provider: selectedBillingItem?.provider || "",
          releasedValue: selectedBillingItem?.releasedValue == null
            ? ""
            : formatCurrency(selectedBillingItem.releasedValue),
          beneficiary: beneficiaryData.beneficiary,
          codBeneficiario: beneficiaryData.codBeneficiario,
          cid: accountCid?.display || "Informar Valor",
          auditedCid: accountCid?.auditedCid || "",
        });
        setBillingItems(itemsResponse.items);
        setBillingGeneralItems(itemsResponse.generalItems || []);
        setBillingHeader(itemsResponse.header || {});
        setBillingTransactionId(itemsResponse.transactionId || null);
      } catch (error) {
        if (error.name === "AbortError") return;
        console.error("Erro ao carregar a conta:", error);
        if (active) setLoadError(error.message || "Não foi possível carregar os dados da conta.");
      } finally {
        if (active) setIsRefreshing(false);
      }
    }
    loadAudit();
    return () => {
      active = false;
      abortController.abort();
    };
  }, [accountNumber, auditNumber, location.state, refreshKey]);

  function refreshAudit() {
    setIsRefreshing(true);
    setRefreshKey((current) => current + 1);
  }

  return (
    <div className={`audit-account${isReadOnly ? " is-read-only" : ""}`}>
      <AccountHeader
        auditNumber={auditNumber}
        accountNumber={accountNumber}
        guideNumber={guideNumber}
        protocolNumber={protocolNumber}
        onBack={() => navigate(`/audits/${auditNumber}`)}
        isReadOnly={isReadOnly}
      />

      <div className="audit-account-content">
        <section className="audit-account-main">
          <AccountData audit={audit} accountNumber={accountNumber} isReadOnly={isReadOnly} />
        </section>

        <PendingIssues auditNumber={auditNumber} accountNumber={accountNumber} />
      </div>

      <AccountActions
        auditNumber={auditNumber}
        accountNumber={accountNumber}
        guideNumber={guideNumber}
        protocolNumber={protocolNumber}
        isRefreshing={isRefreshing}
        onRefresh={refreshAudit}
        isTotalDiscounted={isTotalDiscounted}
        totalDiscountDetails={totalDiscountDetails}
        isReadOnly={isReadOnly}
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

      {loadError && <p className="audit-account-load-error" role="alert">{loadError}</p>}

      <div className="audit-account-tab-content">
        <Suspense fallback={<p className="audit-account-tab-loading">Carregando aba...</p>}>
        {activeTab === "Conta geral" && (
          <AccountGeneral
            items={billingItems.map((item) => {
              const hasGuide = Boolean(item.guideNumber);
              return {
                ...item,
                groupLabel: hasGuide ? "Guia" : "Conta",
                guideNumber: item.guideNumber || item.number,
                  guideItems: effectiveBillingGeneralItems.filter((generalItem) => (
                  hasGuide
                    ? String(generalItem.guideNumber) === String(item.guideNumber)
                    : !generalItem.guideNumber
                )),
              };
            })}
            isTotalDiscounted={isTotalDiscounted}
            onDiscountItem={handleItemAction}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === "Guias" && <AccountGuides items={selectedAccountItems()} />}
        {activeTab === "Procedimentos" && <AccountProcedures audit={audit} items={generalItemsByExpenseType("1", { requiresProcedureAccount: true, procedureType: "P" })} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} isReadOnly={isReadOnly} />}
        {activeTab === "Pacotes" && <AccountPackages audit={audit} items={generalItemsByExpenseType("4", { requiresProcedureAccount: true })} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} isReadOnly={isReadOnly} />}
        {activeTab === "Diárias" && <AccountDailies audit={audit} items={generalItemsByExpenseType("3")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} isReadOnly={isReadOnly} />}
        {activeTab === "Taxas" && <AccountFees audit={audit} items={generalItemsByExpenseType("2")} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} isReadOnly={isReadOnly} />}
        {activeTab === "Materiais" && <AccountMaterials audit={audit} items={generalItemsByExpenseType("3", { requiresMaterialAccount: true })} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} isReadOnly={isReadOnly} />}
        {activeTab === "Medicamentos" && <AccountMedications audit={audit} items={generalItemsByExpenseType("2", { requiresMaterialAccount: true })} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} isReadOnly={isReadOnly} />}
        {activeTab === "OPME" && <AccountOpme audit={audit} items={generalItemsByExpenseType("7", { requiresMaterialAccount: true })} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} isReadOnly={isReadOnly} />}
        {activeTab === "Gases" && <AccountGases audit={audit} items={generalItemsByExpenseType("1", { requiresMaterialAccount: true })} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} isReadOnly={isReadOnly} />}
        {activeTab === "Proc. hemoterápicos" && <AccountHemotherapy audit={audit} items={generalItemsByExpenseType("1", { requiresProcedureAccount: true, procedureType: "HM" })} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} isReadOnly={isReadOnly} />}
        {activeTab === "Honorários" && <AccountHonoraria key={`${accountNumber}-${billingTransactionId}`} auditNumber={auditNumber} accountNumber={accountNumber} transactionId={billingTransactionId} itemDiscounts={itemDiscounts} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} isReadOnly={isReadOnly} />}
        {activeTab === "Itens glosados" && <AccountDiscountedItems items={effectiveBillingGeneralItems.filter((item) => parseCurrency(item.auditedValue) > 0).map((item) => ({ ...item, originTab: getItemOriginTab(item) }))} isTotalDiscounted={isTotalDiscounted} onDiscountItem={handleItemAction} isReadOnly={isReadOnly} />}
        {activeTab === "Aud. antecipada" && <AccountAdvanceAudit />}
        </Suspense>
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

function getItemOriginTab(item) {
  if (item.expenseType === "4") return "Pacotes";
  if (item.expenseType === "3") return item.materialAccountId ? "Materiais" : "Diárias";
  if (item.expenseType === "2") return item.materialAccountId ? "Medicamentos" : "Taxas";
  if (item.expenseType === "7") return "OPME";
  if (item.expenseType === "1" && item.materialAccountId) return "Gases";
  if (item.procedureType === "HM") return "Proc. hemoterápicos";
  return "Procedimentos";
}
