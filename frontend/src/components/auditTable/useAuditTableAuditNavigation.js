import { useRef } from "react";
import { useNavigate } from "react-router-dom";

import { applicationState } from "../../state/applicationState";
import { clearStartAnalysisDecision } from "../../services/audit/workflow/auditEditabilityService";
import { clearCachedAuditBillingItems } from "../../services/audit/items/auditBillingItemsCache";
import { AUDIT_LIST_RETURN_PATH_KEY } from "../../services/audit/listing/auditSelectionService";
import { startAuditEntry } from "../../utils/auditEditability";

export default function useAuditTableAuditNavigation({
  secondConsultation,
  listPath,
  lastFilters,
  pagination,
  persistSearchState,
  setSecondResultPage,
}) {
  const navigate = useNavigate();
  const isOpeningAuditRef = useRef(false);

  return async function handleAuditOpen(audit, resultPagination, guideAccountNumbers = []) {
    if (isOpeningAuditRef.current) return;
    isOpeningAuditRef.current = true;

    const currentResultPage = resultPagination?.currentPage ?? pagination.currentPage;
    if (secondConsultation) {
      setSecondResultPage(currentResultPage);
      persistSearchState({
        currentPage: currentResultPage,
        itemsPerPage: resultPagination?.itemsPerPage ?? pagination.itemsPerPage,
      });
      const sheetParameters = new URLSearchParams({
        date_from: lastFilters?.date_from || "",
        date_to: lastFilters?.date_to || "",
        accounts: guideAccountNumbers.join(","),
      });
      if (lastFilters?.provider_code) {
        sheetParameters.set("provider_code", String(lastFilters.provider_code));
      }
      navigate(`/auditorias/segunda-consulta/${audit.nrSeqAnalise}/ficha?${sheetParameters}`, {
        state: {
          audit,
          returnPath: listPath,
          secondConsultationGuideAccountNumbers: guideAccountNumbers,
        },
      });
      isOpeningAuditRef.current = false;
      return;
    }

    clearCachedAuditBillingItems(audit.nrSeqAnalise);
    startAuditEntry(audit.nrSeqAnalise);
    try {
      await clearStartAnalysisDecision(audit.nrSeqAnalise);
    } catch (error) {
      console.error("Erro ao preparar o início da análise:", error);
    }
    persistSearchState({
      currentPage: currentResultPage,
      itemsPerPage: resultPagination?.itemsPerPage ?? pagination.itemsPerPage,
    });
    applicationState.set(AUDIT_LIST_RETURN_PATH_KEY, listPath);
    applicationState.set("selectedAudit", JSON.stringify(audit));
    navigate(`/audits/${audit.nrSeqAnalise}`, {
      state: {
        audit,
        returnPath: listPath,
      },
    });
    isOpeningAuditRef.current = false;
  };
}
