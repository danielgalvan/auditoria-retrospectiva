import { useEffect, useRef, useState } from "react";

import { getAccountCid } from "../../../services/audit/account/accountCidService";
import {
  cacheAuditBillingItems,
  getCachedAuditBillingItems,
} from "../../../services/audit/items/auditBillingItemsCache";
import { resolveSelectedAudit } from "../../../services/audit/listing/auditSelectionService";
import { getBeneficiaryData } from "../../../services/audit/account/beneficiaryDataService";
import { getAuditBillingItems } from "../../../services/audit/items/billingItemsService";
import { formatCurrency } from "../../../utils/currency";
import { displayValue } from "../../../utils/displayValue";

export function useAuditAccountData(auditNumber, locationState) {
  const [initialLocationState] = useState(() => locationState);
  const [accountNumber, setAccountNumber] = useState(() => locationState?.accountNumber || null);
  const accountNumberRef = useRef(locationState?.accountNumber || null);
  const [audit, setAudit] = useState(null);
  const [billingItems, setBillingItems] = useState([]);
  const [billingGeneralItems, setBillingGeneralItems] = useState([]);
  const [billingHeader, setBillingHeader] = useState({});
  const [billingTransactionId, setBillingTransactionId] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    const abortController = new AbortController();

    async function loadAudit() {
      setLoadError("");
      try {
        const selectedAudit = await resolveSelectedAudit(auditNumber, initialLocationState?.audit);
        if (!active) return;
        if (!selectedAudit) {
          if (active) setAudit(null);
          return;
        }

        const cachedBillingItems =
          refreshKey === 0 ? getCachedAuditBillingItems(auditNumber) : null;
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
          getBeneficiaryData(auditNumber, selectedAudit.nrIdTransacao, {
            signal: abortController.signal,
          }),
        ]);
        const selectedAccountNumber =
          initialLocationState?.accountNumber ||
          accountNumberRef.current ||
          itemsResponse.items[0]?.number;
        const selectedBillingItem = itemsResponse.items.find(
          (item) => String(item.number) === String(selectedAccountNumber),
        );
        const accountCid = selectedAccountNumber
          ? await getAccountCid(auditNumber, itemsResponse.transactionId, selectedAccountNumber, {
              signal: abortController.signal,
            }).catch(() => null)
          : null;

        if (!active) return;
        accountNumberRef.current = selectedAccountNumber || null;
        setAccountNumber(selectedAccountNumber || null);
        setAudit({
          ...selectedAudit,
          batch: selectedBillingItem?.batch || "",
          type: selectedBillingItem?.type || "",
          lotCreationDate: selectedBillingItem?.lotCreationDate || "",
          periodStart: selectedBillingItem?.periodStart || "",
          periodEnd: selectedBillingItem?.periodEnd || "",
          admissionDate: selectedBillingItem?.admissionDate || "",
          dischargeDate: selectedBillingItem?.dischargeDate || "",
          provider: selectedBillingItem?.provider || "",
          releasedValue:
            selectedBillingItem?.releasedValue == null
              ? ""
              : formatCurrency(selectedBillingItem.releasedValue),
          beneficiary: beneficiaryData.beneficiary,
          codBeneficiario: beneficiaryData.codBeneficiario,
          cardNumber: beneficiaryData.cardNumber || "",
          cid: displayValue(accountCid?.display),
          auditedCid: accountCid?.auditedCid || "",
          auditedCids: accountCid?.auditedCids || [],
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
  }, [auditNumber, initialLocationState, refreshKey]);

  return {
    accountNumber,
    audit,
    billingGeneralItems,
    billingHeader,
    billingItems,
    billingTransactionId,
    isRefreshing,
    loadError,
    refreshAudit: () => {
      setIsRefreshing(true);
      setRefreshKey((current) => current + 1);
    },
  };
}
