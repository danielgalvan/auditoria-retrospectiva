import { useAuditWorkflow } from "./useAuditWorkflow";
import AuditWorkflowDialogs from "./AuditWorkflowDialogs";

const noOperation = () => {};

function getFinalizeHint(itemChecklist) {
  if (itemChecklist.error) return itemChecklist.error;
  if (!itemChecklist.hasTransaction) return "Carregue os itens da análise antes de finalizar.";
  if (itemChecklist.isLoading) return "Carregando a conferência dos itens.";
  if (!itemChecklist.isComplete) return "Confira todos os itens antes de finalizar.";
  return undefined;
}

function getChecklistStatus(itemChecklist) {
  if (itemChecklist.error) return itemChecklist.error;
  if (!itemChecklist.hasTransaction) return "Carregue os itens da análise.";
  if (itemChecklist.isLoading) return "Carregando itens...";
  return `Itens conferidos: ${itemChecklist.checkedCount || 0}/${itemChecklist.totalCount || 0}`;
}

function AuditFinalizeAction({
  auditNumber,
  editability = {},
  onRefresh = noOperation,
  itemChecklist = {
    isComplete: false,
    isLoading: false,
    isUpdating: false,
    checkedCount: 0,
    totalCount: 0,
    hasTransaction: false,
  },
}) {
  const workflow = useAuditWorkflow(auditNumber, editability, {
    onAuditUpdate: noOperation,
    onRelease: noOperation,
    onTechnicalStatusUpdate: noOperation,
    onTimingRefresh: onRefresh,
  });
  const finalizeHint = getFinalizeHint(itemChecklist);
  const checklistStatus = getChecklistStatus(itemChecklist);

  return (
    <>
      {workflow.canFinalizeAudit && (
        <span className="audit-finalize-control">
          <button
            type="button"
            className="finalize-audit-button"
            onClick={workflow.openFinalizeDialog}
            disabled={
              workflow.isFinalizing ||
              itemChecklist.isLoading ||
              !itemChecklist.isComplete ||
              itemChecklist.isUpdating
            }
            title={finalizeHint}
          >
            Finalizar análise
          </button>
          <small aria-live="polite">{checklistStatus}</small>
        </span>
      )}
      <AuditWorkflowDialogs auditNumber={auditNumber} workflow={workflow} onlyFinalize />
    </>
  );
}

export default AuditFinalizeAction;
