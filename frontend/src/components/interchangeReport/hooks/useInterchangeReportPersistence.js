import { useState } from "react";

import { getInterchangeReportAccountData } from "../../../services/interchange/reports/interchangeReportAccountDataService";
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
  accountNumber,
  accountData,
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
    if (!accountNumber) return false;
    if (!validateCompleteDateInputs(formElement, setDateValidation)) return false;
    setDateValidation(null);
    if (!validateRequiredInputs(formElement, ({ message }) => setValidationMessage(message)))
      return false;
    setValidationMessage("");

    setIsSaving(true);
    try {
      await saveInterchangeReport(auditNumber, {
        nr_seq_conta: Number(accountNumber),
        ie_conta_parcial: Boolean(accountData.partialAccount),
        dt_periodo_inicio: accountData.periodStart || null,
        dt_periodo_fim: accountData.periodEnd || null,
        nm_beneficiario: accountData.patientName,
        nr_requisicao: accountData.requirementNumber,
        cd_beneficiario: accountData.beneficiaryCode,
        dt_internacao: accountData.admissionAt || null,
        dt_alta: accountData.dischargeAt || null,
        ds_idade: accountData.patientAge,
        procedures: accountData.procedures.map((procedure) => ({
          ie_origem_proced: Number(procedure.originCode),
          cd_procedimento: Number(procedure.code),
          ds_procedimento: procedure.description,
          dt_procedimento: procedure.performedAt || null,
        })),
        details: effectiveReportDetails,
      });
      onSaveSuccess(effectiveReportDetails, accountData, notApplicableUtilizations);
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
    if (!accountNumber) return false;
    setIsDeleting(true);
    try {
      await deleteInterchangeReport(auditNumber, accountNumber);
      const nextAccountData = await getInterchangeReportAccountData(
        auditNumber,
        accountNumber,
        null,
      );
      onDeleteSuccess(nextAccountData);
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
