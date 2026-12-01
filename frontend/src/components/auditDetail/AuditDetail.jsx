import { useCallback, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import { applicationState } from "../../state/applicationState";
import AuditAccessDataDialog from "./accessData/AuditAccessDataDialog";
import AuditDetailHeader from "./auditDetailHeader/AuditDetailHeader";
import AuditTechnicalData from "./auditTechnicalData/AuditTechnicalData";
import BeneficiaryData from "./beneficiaryData/BeneficiaryData";
import BillingBatchData from "./billingBatchData/BillingBatchData";
import PreviousAttendancesCard from "./previousAttendances/PreviousAttendancesCard";
import BillingItems from "./billingItems/table/BillingItems";
import { useAuditEditability } from "../../hooks/useAuditEditability";
import AuditWorkflowDialogs from "./workflow/dialogs/AuditWorkflowDialogs";
import { useAuditWorkflow } from "./workflow/hooks/useAuditWorkflow";
import { useAuditDetailData } from "./data/useAuditDetailData";
import { AuditAnalysisTimingProvider } from "./analysisTiming/auditAnalysisTimingContext";
import { useAuditAnalysisTiming } from "./analysisTiming/useAuditAnalysisTiming";
import { useAuthenticatedSessionValue } from "../../utils/authenticatedSession";
import { hasManagementRole } from "../../utils/auditorRoleAccess";
import { useAuditAccessLog } from "../../hooks/useAuditAccessLog";
import {
  AUDIT_LIST_REFRESH_STATE_KEY,
  AUDIT_LIST_RETURN_PATH_KEY,
} from "../../services/audit/listing/auditSelectionService";

import "./AuditDetail.css";

function AuditDetail() {
  const [isAccessDataDialogOpen, setIsAccessDataDialogOpen] = useState(false);
  const profileRole = useAuthenticatedSessionValue("profileRole", "");
  const profileRoleName = useAuthenticatedSessionValue("profileRoleName", "");
  const canViewAccessData = hasManagementRole(profileRole, profileRoleName);
  const { auditNumber } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const returnPath =
    location.state?.returnPath || applicationState.get(AUDIT_LIST_RETURN_PATH_KEY) || "/";

  const navigateToAuditList = useCallback(
    (message) => navigate(returnPath, { replace: true, state: { infoMessage: message } }),
    [navigate, returnPath],
  );
  const returnToAuditList = useCallback(
    () => navigate(returnPath, { replace: true, state: { [AUDIT_LIST_REFRESH_STATE_KEY]: true } }),
    [navigate, returnPath],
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
    onRelease: returnToAuditList,
    onReturnedToNursing: returnToAuditList,
    onFinalized: returnToAuditList,
    onTechnicalStatusUpdate: detailData.updateTechnicalStatus,
    onTimingRefresh: refreshAnalysisTiming,
  });
  const accessLog = useAuditAccessLog(
    auditNumber,
    workflow.accessType,
    workflow.accessGroupSequence,
    Boolean(detailData.audit && workflow.accessType !== null),
  );
  const isReadOnly = workflow.effectiveReadOnly || !accessLog.isActive;
  const workflowWithAccess = {
    ...workflow,
    effectiveReadOnly: isReadOnly,
    canFinalizeAudit: workflow.canFinalizeAudit && accessLog.isActive && !isReadOnly,
    canReleaseAudit: workflow.canReleaseAudit && accessLog.isActive && !isReadOnly,
    canSendToAnotherGroup: workflow.canSendToAnotherGroup && accessLog.isActive && !isReadOnly,
    canReturnToNursing: workflow.canReturnToNursing && accessLog.isActive && !isReadOnly,
    canUndoFinalizeAudit: workflow.canUndoFinalizeAudit && accessLog.isActive && !isReadOnly,
  };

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
          returnPath={returnPath}
          isReadOnly={isReadOnly}
          status={workflow.status}
          statusCode={workflow.statusCode}
          isFinalized={editability.isFinalized}
          requiresStartConfirmation={workflow.requiresStartConfirmation}
          isResponsible={workflow.isResponsible || workflow.startAnalysisDecision === "started"}
          message={workflow.effectiveReadOnlyMessage}
          canAssumeAudit={workflow.canAssumeAudit}
          onAssumeAudit={workflow.openAssumeDialog}
          canReleaseAudit={workflowWithAccess.canReleaseAudit}
          onReleaseAudit={workflow.openReleaseDialog}
          canUndoFinalizeAudit={workflowWithAccess.canUndoFinalizeAudit}
          onUndoFinalizeAudit={workflow.openUndoFinalizeDialog}
          canSendToAnotherGroup={workflowWithAccess.canSendToAnotherGroup}
          onSendToAnotherGroup={workflow.openSendToAnotherGroupDialog}
          canReturnToNursing={workflowWithAccess.canReturnToNursing}
          onReturnToNursing={workflow.openReturnToNursingDialog}
        />

        <section className="audit-detail-data-grid">
          <AuditTechnicalData data={detailData.technicalData} />
          <BeneficiaryData data={detailData.beneficiaryData} />
          <BillingBatchData
            data={detailData.billingBatchData}
            guideAuthorizations={detailData.audit.guideAuthorizations}
          />
          <PreviousAttendancesCard audit={detailData.audit} />
        </section>

        <BillingItems
          auditNumber={auditNumber}
          items={detailData.billingItems}
          preferredAccountNumbers={location.state?.secondConsultationGuideAccountNumbers || []}
          error={detailData.billingItemsError}
          transactionId={detailData.billingItemsTransactionId}
          beneficiaryCode={detailData.beneficiaryData?.codBeneficiario}
          isRefreshing={detailData.isRefreshingBillingItems}
          onRefresh={detailData.refreshBillingItems}
          isReadOnly={isReadOnly}
          showAccessData={canViewAccessData}
          onShowAccessData={() => setIsAccessDataDialogOpen(true)}
        />
        {accessLog.isStarting && <p role="status">Registrando acesso à análise…</p>}
        {accessLog.error && (
          <p role="alert">
            {accessLog.error} Edição bloqueada até que o acesso seja registrado.{" "}
            <button type="button" onClick={accessLog.retry}>
              Tentar novamente
            </button>
          </p>
        )}
        <AuditWorkflowDialogs auditNumber={auditNumber} workflow={workflowWithAccess} />
        {canViewAccessData && isAccessDataDialogOpen && (
          <AuditAccessDataDialog
            auditNumber={auditNumber}
            onClose={() => setIsAccessDataDialogOpen(false)}
          />
        )}
      </div>
    </AuditAnalysisTimingProvider>
  );
}

export default AuditDetail;
