import { useCallback } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import AuditDetailHeader from "./auditDetailHeader/AuditDetailHeader";
import AuditTechnicalData from "./auditTechnicalData/AuditTechnicalData";
import BeneficiaryData from "./beneficiaryData/BeneficiaryData";
import BillingBatchData from "./billingBatchData/BillingBatchData";
import BillingItems from "./billingItems/BillingItems";
import { useAuditEditability } from "../../hooks/useAuditEditability";
import AuditWorkflowDialogs from "./AuditWorkflowDialogs";
import { useAuditWorkflow } from "./useAuditWorkflow";
import { useAuditDetailData } from "./useAuditDetailData";
import { AuditAnalysisTimingProvider } from "./auditAnalysisTimingContext";
import { useAuditAnalysisTiming } from "./useAuditAnalysisTiming";

import "./AuditDetail.css";

function AuditDetail() {
  const { auditNumber } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const navigateToAuditList = useCallback(
    (message) => {
      navigate("/", { replace: true, state: { infoMessage: message } });
    },
    [navigate],
  );
  const handleAuditNotFound = useCallback(
    () => navigateToAuditList(`A auditoria nº ${auditNumber} não foi encontrada.`),
    [auditNumber, navigateToAuditList],
  );
  const handleBeneficiaryNotFound = useCallback(
    () =>
      navigateToAuditList(
        `A auditoria nº ${auditNumber} não possui dados de beneficiário no Tasy.`,
      ),
    [auditNumber, navigateToAuditList],
  );
  const detailData = useAuditDetailData(auditNumber, location.state, {
    onAuditNotFound: handleAuditNotFound,
    onBeneficiaryNotFound: handleBeneficiaryNotFound,
  });
  const editability = useAuditEditability(auditNumber);
  const { refresh: refreshAnalysisTiming, ...analysisTiming } = useAuditAnalysisTiming(auditNumber);
  const workflow = useAuditWorkflow(auditNumber, editability, {
    onAuditUpdate: detailData.updateAudit,
    onRelease: () => navigate("/"),
    onTechnicalStatusUpdate: detailData.updateTechnicalStatus,
    onTimingRefresh: refreshAnalysisTiming,
  });

  if (detailData.isLoading) {
    return <p className="audit-detail-feedback">Carregando auditoria...</p>;
  }

  if (!detailData.audit) {
    return <p className="audit-detail-feedback">Auditoria não encontrada.</p>;
  }

  return (
    <AuditAnalysisTimingProvider value={analysisTiming}>
      <div className="audit-detail">
        <AuditDetailHeader
          auditNumber={auditNumber}
          isReadOnly={workflow.effectiveReadOnly}
          status={workflow.status}
          statusCode={workflow.statusCode}
          message={workflow.effectiveReadOnlyMessage}
          canAssumeAudit={workflow.canAssumeAudit}
          onAssumeAudit={workflow.openAssumeDialog}
          canReleaseAudit={workflow.canReleaseAudit}
          onReleaseAudit={workflow.openReleaseDialog}
          canFinalizeAudit={workflow.canFinalizeAudit}
          onFinalizeAudit={workflow.openFinalizeDialog}
          canUndoFinalizeAudit={workflow.canUndoFinalizeAudit}
          onUndoFinalizeAudit={workflow.openUndoFinalizeDialog}
          canSendToAnotherGroup={workflow.canSendToAnotherGroup}
          onSendToAnotherGroup={workflow.openSendToAnotherGroupDialog}
        />

        <section className="audit-detail-data-grid">
          <AuditTechnicalData data={detailData.technicalData} />
          <BeneficiaryData data={detailData.beneficiaryData} />
          <BillingBatchData data={detailData.billingBatchData} />
        </section>

        <BillingItems
          auditNumber={auditNumber}
          beneficiaryType={detailData.audit.beneficiaryType}
          items={detailData.billingItems}
          error={detailData.billingItemsError}
          transactionId={detailData.billingItemsTransactionId}
          beneficiaryCode={detailData.beneficiaryData?.codBeneficiario}
          isRefreshing={detailData.isRefreshingBillingItems}
          onRefresh={detailData.refreshBillingItems}
          isReadOnly={workflow.effectiveReadOnly}
        />
        <AuditWorkflowDialogs auditNumber={auditNumber} workflow={workflow} />
      </div>
    </AuditAnalysisTimingProvider>
  );
}

export default AuditDetail;
