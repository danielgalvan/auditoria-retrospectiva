import { useState } from "react";

import { getInterchangeReportAnalysisData } from "../../../services/interchange/reports/interchangeReportAnalysisDataService";
import {
  deleteInterchangeReport,
  saveInterchangeReport,
} from "../../../services/interchange/reports/interchangeReportInterfaceService";
import {
  validateCompleteDateInputs,
  validateRequiredInputs,
} from "../../../utils/dateInputValidation";

export function useInterchangeReportPersistence({
  auditNumber,
  analysisData,
  effectiveReportDetails,
  notApplicableUtilizations,
  onSaveSuccess,
  onDeleteSuccess,
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [validationMessage, setValidationMessage] = useState("");
  const [dateValidation, setDateValidation] = useState(null);

  async function saveReport(formElement) {
    if (!validateCompleteDateInputs(formElement, setDateValidation)) return false;
    setDateValidation(null);
    if (!validateRequiredInputs(formElement, ({ message }) => setValidationMessage(message)))
      return false;
    setValidationMessage("");

    setIsSaving(true);
    try {
      await saveInterchangeReport(auditNumber, {
        ie_conta_parcial: Boolean(analysisData.partialAccount),
        dt_periodo_inicio: analysisData.periodStart || null,
        dt_periodo_fim: analysisData.periodEnd || null,
        nm_beneficiario: analysisData.patientName,
        nr_requisicao: analysisData.requirementNumber,
        cd_beneficiario: analysisData.beneficiaryCode,
        dt_internacao: analysisData.admissionAt || null,
        dt_alta: analysisData.dischargeAt || null,
        ds_idade: analysisData.patientAge,
        procedures: analysisData.procedures.map((procedure) => ({
          ie_origem_proced: Number(procedure.originCode),
          cd_procedimento: Number(procedure.code),
          ds_procedimento: procedure.description,
          dt_procedimento: procedure.performedAt || null,
        })),
        details: effectiveReportDetails,
      });
      onSaveSuccess(effectiveReportDetails, analysisData, notApplicableUtilizations);
      return true;
    } catch (error) {
      console.error("Erro ao salvar relatório de intercâmbio:", error);
      setValidationMessage(error.message || "Não foi possível salvar o relatório de intercâmbio.");
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteReport() {
    setIsDeleting(true);
    try {
      await deleteInterchangeReport(auditNumber);
      const nextAnalysisData = await getInterchangeReportAnalysisData(auditNumber);
      onDeleteSuccess(nextAnalysisData);
      return true;
    } catch (error) {
      console.error("Erro ao excluir relatório de intercâmbio:", error);
      return false;
    } finally {
      setIsDeleting(false);
    }
  }

  return {
    dateValidation,
    deleteReport,
    isDeleting,
    isSaving,
    saveReport,
    setDateValidation,
    validationMessage,
  };
}
