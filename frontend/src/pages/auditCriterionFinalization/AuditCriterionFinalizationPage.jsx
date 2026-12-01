import CriterionFinalizationWorkflow from "../../components/auditTable/CriterionFinalizationWorkflow";
import { usePopupParentGuard } from "../../hooks/usePopupParentGuard";

function AuditCriterionFinalizationPage() {
  usePopupParentGuard();

  return <CriterionFinalizationWorkflow />;
}

export default AuditCriterionFinalizationPage;
