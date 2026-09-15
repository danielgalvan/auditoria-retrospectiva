import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import { getAuditBillingItems } from "../../services/billingItemsService";
import { getBeneficiaryData } from "../../services/beneficiaryDataService";
import { getBillingBatchData } from "../../services/billingBatchDataService";
import { resolveSelectedAudit } from "../../services/auditSelectionService";
import {
  cacheAuditBillingItems,
  getCachedAuditBillingItems,
} from "../../services/auditBillingItemsCache";

import AuditDetailHeader from "./auditDetailHeader/AuditDetailHeader";
import AuditTechnicalData from "./auditTechnicalData/AuditTechnicalData";
import BeneficiaryData from "./beneficiaryData/BeneficiaryData";
import BillingBatchData from "./billingBatchData/BillingBatchData";
import BillingItems from "./billingItems/BillingItems";
import AppDialog from "../dialog/AppDialog";
import { useAuditEditability } from "../../hooks/useAuditEditability";
import { saveStartAnalysisDecision } from "../../services/auditEditabilityService";
import {
  acknowledgeAuditReadOnlyDialog,
  AUDIT_NOT_STARTED_MESSAGE,
  getStartAnalysisDecision,
  shouldShowAuditReadOnlyDialog,
  shouldShowStartAnalysisDialog,
  setStartAnalysisDecision,
  getReadOnlyAuditMessage,
} from "../../utils/auditEditability";

import "./AuditDetail.css";

function AuditDetail() {
  const { auditNumber } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [audit, setAudit] = useState(null);
  const [technicalData, setTechnicalData] = useState(null);
  const [beneficiaryData, setBeneficiaryData] = useState(null);
  const [billingBatchData, setBillingBatchData] = useState(null);
  const [billingItems, setBillingItems] = useState([]);
  const [billingItemsError, setBillingItemsError] = useState("");
  const [billingItemsTransactionId, setBillingItemsTransactionId] = useState(null);
  const [isRefreshingBillingItems, setIsRefreshingBillingItems] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [, setReadOnlyDialogAcknowledgement] = useState(0);
  const [startAnalysisDecisionState, setStartAnalysisDecisionState] = useState(
    () => ({ auditNumber: String(auditNumber), value: getStartAnalysisDecision(auditNumber) }),
  );
  const [isSavingStartDecision, setIsSavingStartDecision] = useState(false);
  const { isReadOnly, status: editabilityStatus, statusCode: editabilityStatusCode, message: editabilityMessage, requiresStartConfirmation, isResolved: isEditabilityResolved } = useAuditEditability(auditNumber);
  const startAnalysisDecision = startAnalysisDecisionState.auditNumber === String(auditNumber)
    ? startAnalysisDecisionState.value
    : getStartAnalysisDecision(auditNumber);
  const analysisWasNotStarted = requiresStartConfirmation && startAnalysisDecision === "declined";
  const effectiveReadOnly = isReadOnly || analysisWasNotStarted;
  const effectiveReadOnlyMessage = analysisWasNotStarted
    ? AUDIT_NOT_STARTED_MESSAGE
    : editabilityMessage;
  const isReadOnlyDialogOpen = isEditabilityResolved
    && effectiveReadOnly
    && !analysisWasNotStarted
    && shouldShowAuditReadOnlyDialog(auditNumber);
  const isStartAnalysisDialogOpen = isEditabilityResolved
    && !isReadOnly
    && requiresStartConfirmation
    && !startAnalysisDecision
    && shouldShowStartAnalysisDialog(auditNumber);

  async function handleStartAnalysisDecision(value) {
    setIsSavingStartDecision(true);
    try {
      await saveStartAnalysisDecision(auditNumber, value);
      setStartAnalysisDecision(auditNumber, value);
      setStartAnalysisDecisionState({ auditNumber: String(auditNumber), value });
    } catch (error) {
      console.error("Erro ao registrar início da análise:", error);
    } finally {
      setIsSavingStartDecision(false);
    }
  }

  useEffect(() => {
    const abortController = new AbortController();

    async function loadAuditDetail() {
      try {
        const selectedAudit = await resolveSelectedAudit(auditNumber, location.state?.audit);
        if (!selectedAudit) {
          setAudit(null);
          return;
        }
        const cachedBillingItems = getCachedAuditBillingItems(auditNumber);
        const [itemsResult, beneficiary, batchData] = await Promise.all([
          (cachedBillingItems
            ? Promise.resolve(cachedBillingItems)
            : getAuditBillingItems(auditNumber, { signal: abortController.signal }).then((response) => {
              cacheAuditBillingItems(auditNumber, response);
              return response;
            }))
            .then((response) => ({ response, error: null }))
            .catch((error) => ({ response: { items: [], transactionId: null }, error })),
          getBeneficiaryData(auditNumber, selectedAudit.nrIdTransacao, { signal: abortController.signal }),
          getBillingBatchData(auditNumber, selectedAudit.nrIdTransacao, { signal: abortController.signal }),
        ]);
        setAudit(selectedAudit);
        setBillingItems(itemsResult.response.items);
        setBillingItemsTransactionId(itemsResult.response.transactionId);
        setBillingItemsError(itemsResult.error?.message || "");
        setTechnicalData({
          auditNumber: selectedAudit.nrSeqAnalise,
          status: selectedAudit.status,
          periodStart: selectedAudit.startDate,
          periodEnd: selectedAudit.endDate,
          amountPresented: selectedAudit.presentedValue,
          amountCalculated: selectedAudit.calculatedValue,
          amountDiscounted: selectedAudit.discountedValue,
          amountReleased: selectedAudit.releasedValue,
          auditor: selectedAudit.responsible,
        });
        setBeneficiaryData(beneficiary);
        setBillingBatchData(batchData);
      } catch (error) {
        if (error.name === "AbortError") return;
        if (error.code === "AUDIT_NOT_FOUND") {
          navigate("/", {
            replace: true,
            state: {
              infoMessage: `A auditoria nº ${auditNumber} não foi encontrada.`,
            },
          });
          return;
        }

        if (error.code === "BENEFICIARY_NOT_FOUND") {
          navigate("/", {
            replace: true,
            state: {
              infoMessage: `A auditoria nº ${auditNumber} não possui dados de beneficiário no Tasy.`,
            },
          });
          return;
        }

        console.error("Erro ao carregar detalhes da auditoria:", error);
      } finally {
        setIsLoading(false);
      }
    }

    loadAuditDetail();
    return () => abortController.abort();
  }, [auditNumber, location.state, navigate]);

  async function handleRefreshBillingItems() {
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

  if (isLoading) {
    return (
      <p className="audit-detail-feedback">
        Carregando auditoria...
      </p>
    );
  }

  if (!audit) {
    return (
      <p className="audit-detail-feedback">
        Auditoria não encontrada.
      </p>
    );
  }

  return (
    <div className="audit-detail">
      <AuditDetailHeader
        auditNumber={auditNumber}
        isReadOnly={effectiveReadOnly}
        status={editabilityStatus}
        statusCode={editabilityStatusCode}
        message={effectiveReadOnlyMessage}
      />

      <section className="audit-detail-data-grid">
        <AuditTechnicalData data={technicalData} />
        <BeneficiaryData data={beneficiaryData} />
        <BillingBatchData data={billingBatchData} />
      </section>

      <BillingItems
        auditNumber={auditNumber}
        items={billingItems}
        error={billingItemsError}
        transactionId={billingItemsTransactionId}
        beneficiaryCode={beneficiaryData?.codBeneficiario}
        isRefreshing={isRefreshingBillingItems}
        onRefresh={handleRefreshBillingItems}
        isReadOnly={effectiveReadOnly}
      />
      {isStartAnalysisDialogOpen && (
        <AppDialog
          title="Iniciar análise"
          footer={<><button type="button" disabled={isSavingStartDecision} onClick={() => handleStartAnalysisDecision("declined")}>Não</button><button type="button" disabled={isSavingStartDecision} onClick={() => handleStartAnalysisDecision("started")}>Sim</button></>}
        >
          <p>Deseja iniciar a análise do grupo selecionado?</p>
        </AppDialog>
      )}
      {isReadOnlyDialogOpen && (
        <AppDialog
          title="Análise finalizada"
          footer={<button type="button" onClick={() => {
            acknowledgeAuditReadOnlyDialog(auditNumber);
            setReadOnlyDialogAcknowledgement((current) => current + 1);
          }}>Entendi</button>}
        >
          <p>{getReadOnlyAuditMessage(editabilityStatus, editabilityStatusCode, effectiveReadOnlyMessage)}</p>
          <p>Os itens podem ser consultados, mas não podem ser alterados.</p>
        </AppDialog>
      )}
    </div>
  );
}

export default AuditDetail;
