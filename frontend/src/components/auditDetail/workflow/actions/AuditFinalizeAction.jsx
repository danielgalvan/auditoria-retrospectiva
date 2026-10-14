import { useAuditWorkflow } from "../hooks/useAuditWorkflow";
import AuditWorkflowDialogs from "../dialogs/AuditWorkflowDialogs";

const noOperation = () => {};

function AuditFinalizeAction({
  auditNumber,
  editability = {},
  onRefresh = noOperation,
  onFinalized = noOperation,
}) {
  const workflow = useAuditWorkflow(auditNumber, editability, {
    onAuditUpdate: noOperation,
    onRelease: noOperation,
    onTechnicalStatusUpdate: noOperation,
    onTimingRefresh: onRefresh,
    onFinalized,
  });
  return (
    <>
      {workflow.canFinalizeAudit && (
        <button
          type="button"
          className="finalize-audit-button"
          onClick={workflow.openFinalizeDialog}
          disabled={workflow.isFinalizing}
        >
          Finalizar análise
        </button>
      )}
      <AuditWorkflowDialogs auditNumber={auditNumber} workflow={workflow} onlyFinalize />
    </>
  );
}

export default AuditFinalizeAction;
