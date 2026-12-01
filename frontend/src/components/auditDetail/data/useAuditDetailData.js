import { useEffect, useState } from "react";

import {
  cacheAuditBillingItems,
  getCachedAuditBillingItems,
} from "../../../services/audit/items/auditBillingItemsCache";
import { resolveSelectedAudit } from "../../../services/audit/listing/auditSelectionService";
import { getBeneficiaryData } from "../../../services/audit/account/beneficiaryDataService";
import { getBillingBatchData } from "../../../services/audit/account/billingBatchDataService";
import { getAuditBillingItems } from "../../../services/audit/items/billingItemsService";

/** Carrega e mantém sincronizado o contexto necessário para a tela da auditoria. */
export function useAuditDetailData(
  auditNumber,
  locationState,
  { onAuditNotFound, onBeneficiaryNotFound },
) {
  const [audit, setAudit] = useState(null);
  const [technicalData, setTechnicalData] = useState(null);
  const [beneficiaryData, setBeneficiaryData] = useState(null);
  const [billingBatchData, setBillingBatchData] = useState(null);
  const [billingItems, setBillingItems] = useState([]);
  const [billingItemsError, setBillingItemsError] = useState("");
  const [billingItemsTransactionId, setBillingItemsTransactionId] = useState(null);
  const [isRefreshingBillingItems, setIsRefreshingBillingItems] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const abortController = new AbortController();

    async function loadAuditDetail() {
      setIsLoading(true);
      try {
        const selectedAudit = await resolveSelectedAudit(auditNumber, locationState?.audit);
        if (abortController.signal.aborted) return;
        if (!selectedAudit) {
          setAudit(null);
          return;
        }
        const cachedBillingItems = getCachedAuditBillingItems(auditNumber);
        const [itemsResult, beneficiary, batchData] = await Promise.all([
          (cachedBillingItems
            ? Promise.resolve(cachedBillingItems)
            : getAuditBillingItems(auditNumber, { signal: abortController.signal }).then(
                (response) => {
                  cacheAuditBillingItems(auditNumber, response);
                  return response;
                },
              )
          )
            .then((response) => ({ response, error: null }))
            .catch((error) => ({ response: { items: [], transactionId: null }, error })),
          getBeneficiaryData(auditNumber, selectedAudit.nrIdTransacao, {
            signal: abortController.signal,
          }),
          getBillingBatchData(auditNumber, selectedAudit.nrIdTransacao, {
            signal: abortController.signal,
          }),
        ]);

        if (abortController.signal.aborted) return;
        setAudit(selectedAudit);
        setBillingItems(itemsResult.response.items);
        setBillingItemsTransactionId(itemsResult.response.transactionId);
        setBillingItemsError(itemsResult.error?.message || "");
        setTechnicalData(createTechnicalData(selectedAudit));
        setBeneficiaryData(beneficiary);
        setBillingBatchData(batchData);
      } catch (error) {
        if (abortController.signal.aborted || error.name === "AbortError") return;
        if (error.code === "AUDIT_NOT_FOUND") {
          onAuditNotFound();
          return;
        }
        if (error.code === "BENEFICIARY_NOT_FOUND") {
          onBeneficiaryNotFound();
          return;
        }
        console.error("Erro ao carregar detalhes da auditoria:", error);
      } finally {
        if (!abortController.signal.aborted) setIsLoading(false);
      }
    }

    loadAuditDetail();
    return () => abortController.abort();
  }, [auditNumber, locationState, onAuditNotFound, onBeneficiaryNotFound]);

  async function refreshBillingItems() {
    setIsRefreshingBillingItems(true);
    try {
      const itemsResponse = await getAuditBillingItems(auditNumber);
      cacheAuditBillingItems(auditNumber, itemsResponse);
      setBillingItems(itemsResponse.items);
      setBillingItemsTransactionId(itemsResponse.transactionId);
      setBillingItemsError("");
    } catch (error) {
      console.error("Erro ao atualizar itens faturados:", error);
      setBillingItemsError(error.message);
    } finally {
      setIsRefreshingBillingItems(false);
    }
  }

  function updateAudit(updates) {
    setAudit((current) => (current ? { ...current, ...updates } : current));

    if (Object.prototype.hasOwnProperty.call(updates, "responsible")) {
      setTechnicalData((current) =>
        current ? { ...current, auditor: updates.responsible || "—" } : current,
      );
    }
  }

  return {
    audit,
    beneficiaryData,
    billingBatchData,
    billingItems,
    billingItemsError,
    billingItemsTransactionId,
    isLoading,
    isRefreshingBillingItems,
    refreshBillingItems,
    updateAudit,
    updateTechnicalStatus: (status) =>
      setTechnicalData((current) => (current ? { ...current, status } : current)),
    technicalData,
  };
}

function createTechnicalData(audit) {
  return {
    auditNumber: audit.nrSeqAnalise,
    status: audit.status,
    periodStart: audit.startDate,
    periodEnd: audit.endDate,
    amountPresented: audit.presentedValue,
    amountCalculated: audit.calculatedValue,
    amountDiscounted: audit.discountedValue,
    amountReleased: audit.releasedValue,
    auditor: audit.responsible,
  };
}
