import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import { getAuditBillingItems } from "../../services/billingItemsService";
import { getBeneficiaryData } from "../../services/beneficiaryDataService";
import { getBillingBatchData } from "../../services/billingBatchDataService";
import { resolveSelectedAudit, updateCachedAudit } from "../../services/auditSelectionService";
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
import { finalizeAuditAnalysis, releaseAuditAssumption, saveStartAnalysisDecision, undoFinalizeAuditAnalysis } from "../../services/auditEditabilityService";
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
  const [isReleaseDialogOpen, setIsReleaseDialogOpen] = useState(false);
  const [isAssumeDialogOpen, setIsAssumeDialogOpen] = useState(false);
  const [isFinalizeDialogOpen, setIsFinalizeDialogOpen] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [finalizeError, setFinalizeError] = useState("");
  const [isUndoFinalizeDialogOpen, setIsUndoFinalizeDialogOpen] = useState(false);
  const [isSendToAnotherGroupDialogOpen, setIsSendToAnotherGroupDialogOpen] = useState(false);
  const [isReleasing, setIsReleasing] = useState(false);
  const [releaseError, setReleaseError] = useState("");
  const { isReadOnly, status: editabilityStatus, statusCode: editabilityStatusCode, message: editabilityMessage, responsibleUsername, finalizedGroupSequence, requiresStartConfirmation, isTechnicalGroup, isResolved: isEditabilityResolved, refresh: refreshEditability } = useAuditEditability(auditNumber);
  const sessionUsername = sessionStorage.getItem("username") || "";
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
  const isAssumingUnassignedAudit = editabilityStatus === "Em auditoria";
  const canReleaseAudit = Boolean(
    sessionUsername
    && responsibleUsername?.toUpperCase() === sessionUsername.toUpperCase(),
  );
  const canFinalizeAudit = canReleaseAudit && !effectiveReadOnly;
  const canReleaseCurrentAudit = canReleaseAudit && !effectiveReadOnly;
  const canAssumeAudit = Boolean(
    isEditabilityResolved
    && requiresStartConfirmation
    && startAnalysisDecision !== "started"
    && (!isReadOnly || analysisWasNotStarted),
  );
  const isWaitingForAudit = editabilityStatusCode === "G"
    || editabilityStatus?.toUpperCase() === "AGUARDANDO AUDITORIA";
  const isInAudit = editabilityStatusCode === "A"
    || editabilityStatus?.toUpperCase() === "EM AUDITORIA";
  const canSendToAnotherGroup = Boolean(
    isEditabilityResolved
    && (
      (isTechnicalGroup && isWaitingForAudit)
      || (isTechnicalGroup && isInAudit && !responsibleUsername)
      || (canReleaseAudit && isInAudit)
    ),
  );

  async function handleStartAnalysisDecision(value) {
    setIsAssumeDialogOpen(false);
    setIsSavingStartDecision(true);
    try {
      const editability = await saveStartAnalysisDecision(auditNumber, value);
      setStartAnalysisDecision(auditNumber, value);
      setStartAnalysisDecisionState({ auditNumber: String(auditNumber), value });
      if (value === "started") {
        const updates = editability.audit || {
          status: editability.status || "Em auditoria",
          ...(editability.responsibleUsername
            ? { responsible: editability.responsibleUsername }
            : {}),
        };
        updateCachedAudit(auditNumber, updates);
        setAudit((current) => (current ? { ...current, ...updates } : current));
        setTechnicalData((current) => (current ? { ...current, status: updates.status } : current));
        refreshEditability?.();
      }
    } catch (error) {
      console.error("Erro ao registrar início da análise:", error);
    } finally {
      setIsSavingStartDecision(false);
    }
  }

  async function handleReleaseAudit() {
    setIsReleasing(true);
    setReleaseError("");
    try {
      const result = await releaseAuditAssumption(auditNumber);
      if (result.audit) updateCachedAudit(auditNumber, result.audit);
      setIsReleaseDialogOpen(false);
      navigate("/");
    } catch (error) {
      setReleaseError(error.message);
    } finally {
      setIsReleasing(false);
    }
  }

  async function handleFinalizeAudit() {
    setIsFinalizing(true);
    setFinalizeError("");
    try {
      const result = await finalizeAuditAnalysis(auditNumber);
      if (result.audit) {
        updateCachedAudit(auditNumber, result.audit);
        setAudit((current) => (current ? { ...current, ...result.audit } : current));
      }
      setIsFinalizeDialogOpen(false);
      refreshEditability?.();
    } catch (error) {
      setFinalizeError(error.message);
    } finally {
      setIsFinalizing(false);
    }
  }

  async function handleUndoFinalizeAudit() {
    setIsFinalizing(true); setFinalizeError("");
    try {
      const result = await undoFinalizeAuditAnalysis(auditNumber);
      if (result.audit) updateCachedAudit(auditNumber, result.audit);
      setIsUndoFinalizeDialogOpen(false); refreshEditability?.();
    } catch (error) { setFinalizeError(error.message); } finally { setIsFinalizing(false); }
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
        canAssumeAudit={canAssumeAudit}
        onAssumeAudit={() => setIsAssumeDialogOpen(true)}
        canReleaseAudit={canReleaseCurrentAudit}
        onReleaseAudit={() => setIsReleaseDialogOpen(true)}
        canFinalizeAudit={canFinalizeAudit}
        onFinalizeAudit={() => { setFinalizeError(""); setIsFinalizeDialogOpen(true); }}
        canUndoFinalizeAudit={Boolean(finalizedGroupSequence)}
        onUndoFinalizeAudit={() => { setFinalizeError(""); setIsUndoFinalizeDialogOpen(true); }}
        canSendToAnotherGroup={canSendToAnotherGroup}
        onSendToAnotherGroup={() => setIsSendToAnotherGroupDialogOpen(true)}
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
      {(isStartAnalysisDialogOpen || isAssumeDialogOpen) && (
        <AppDialog
          title={isAssumingUnassignedAudit ? "Assumir auditoria" : "Iniciar análise"}
          footer={<><button type="button" disabled={isSavingStartDecision} onClick={() => handleStartAnalysisDecision("declined")}>Não</button><button type="button" disabled={isSavingStartDecision} onClick={() => handleStartAnalysisDecision("started")}>Sim</button></>}
        >
          <p>{isAssumingUnassignedAudit
            ? "Deseja assumir esta auditoria pelo grupo selecionado?"
            : "Deseja iniciar a análise do grupo selecionado?"}</p>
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
      {isReleaseDialogOpen && (
        <AppDialog
          title="Desvincular-se da auditoria"
          footer={<><button type="button" disabled={isReleasing} onClick={() => setIsReleaseDialogOpen(false)}>Cancelar</button><button type="button" className="release-audit-confirm" disabled={isReleasing} onClick={handleReleaseAudit}>{isReleasing ? "Desvinculando…" : "Desvincular"}</button></>}
        >
          <p>Deseja desvincular-se desta auditoria?</p>
          {releaseError && <p className="release-audit-error">{releaseError}</p>}
        </AppDialog>
      )}
      {isFinalizeDialogOpen && (
        <AppDialog
          title="Finalizar análise"
          footer={<><button type="button" disabled={isFinalizing} onClick={() => setIsFinalizeDialogOpen(false)}>Cancelar</button><button type="button" className="release-audit-confirm" disabled={isFinalizing} onClick={handleFinalizeAudit}>{isFinalizing ? "Finalizando…" : "Finalizar"}</button></>}
        >
          <p>Deseja finalizar esta análise?</p>
          {finalizeError && <p className="release-audit-error">{finalizeError}</p>}
        </AppDialog>
      )}
      {isUndoFinalizeDialogOpen && (
        <AppDialog title="Desfazer finalização" footer={<><button type="button" disabled={isFinalizing} onClick={() => setIsUndoFinalizeDialogOpen(false)}>Cancelar</button><button type="button" className="release-audit-confirm" disabled={isFinalizing} onClick={handleUndoFinalizeAudit}>{isFinalizing ? "Desfazendo…" : "Desfazer finalização"}</button></>}>
          <p>Deseja desfazer a finalização desta análise?</p>
          {finalizeError && <p className="release-audit-error">{finalizeError}</p>}
        </AppDialog>
      )}
      {isSendToAnotherGroupDialogOpen && (
        <AppDialog
          title="Enviar para outro grupo"
          footer={<button type="button" onClick={() => setIsSendToAnotherGroupDialogOpen(false)}>Cancelar</button>}
        >
          <p>Selecione o grupo de destino para enviar esta auditoria.</p>
        </AppDialog>
      )}
    </div>
  );
}

export default AuditDetail;
