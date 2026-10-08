import { useEffect, useState } from "react";

import { getInterchangeReportAccountData } from "../../services/interchangeReportAccountDataService";
import { getInterchangeProcedureOrigins } from "../../services/interchangeProcedureOriginsService";
import { getInterchangeReportDoctors } from "../../services/interchangeReportDoctorsService";
import {
  deleteInterchangeReport,
  getSavedInterchangeReport,
  saveInterchangeReport,
} from "../../services/interchangeReportInterfaceService";
import {
  validateCompleteDateInputs,
  validateRequiredInputs,
} from "../../utils/dateInputValidation";
import { useAuthenticatedSessionValue } from "../../utils/authenticatedSession";
import {
  EMPTY_ACCOUNT_DATA,
  createInitialProcedureAnswers,
  createInitialReportDetails,
  createInitialUtilizations,
  createProcedureAnswersFromDetails,
  createSavedSnapshot,
  createUtilizationsFromDetails,
} from "./interchangeReportConfig";

export function useInterchangeReport(auditNumber, accountNumber) {
  const profileRole = useAuthenticatedSessionValue("profileRole", "");
  const isNurse = profileRole === "E";
  const isPhysician = profileRole === "M";
  const [formVersion, setFormVersion] = useState(0);
  const [isNewForm, setIsNewForm] = useState(false);
  const [accountData, setAccountData] = useState(EMPTY_ACCOUNT_DATA);
  const [procedureOrigins, setProcedureOrigins] = useState([]);
  const [reportDoctors, setReportDoctors] = useState([]);
  const [procedureAnswers, setProcedureAnswers] = useState(createInitialProcedureAnswers);
  const [notApplicableUtilizations, setNotApplicableUtilizations] =
    useState(createInitialUtilizations);
  const [reportDetails, setReportDetails] = useState(createInitialReportDetails);
  const [doctorSelectionTouched, setDoctorSelectionTouched] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasSavedReport, setHasSavedReport] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [validationMessage, setValidationMessage] = useState("");
  const [dateValidation, setDateValidation] = useState(null);

  const defaultDoctor = isNurse
    ? reportDoctors.length === 1
      ? reportDoctors[0]
      : null
    : isPhysician
      ? reportDoctors.find((doctor) => doctor.isCurrentUser)
      : null;
  const effectiveReportDetails =
    isNewForm &&
    !hasSavedReport &&
    !doctorSelectionTouched &&
    !reportDetails.NR_SEQ_GRUPO_MEMBRO_MED
      ? {
          ...reportDetails,
          NR_SEQ_GRUPO_MEMBRO_MED: defaultDoctor?.code || null,
        }
      : reportDetails;
  const hasUnsavedChanges =
    !hasSavedReport ||
    createSavedSnapshot(accountData, effectiveReportDetails, notApplicableUtilizations) !==
      savedSnapshot;

  function updateAccountData(field, value) {
    setAccountData((data) => ({ ...data, [field]: value }));
    setDateValidation(null);
  }

  function updateReportDetail(field, value) {
    if (field === "NR_SEQ_GRUPO_MEMBRO_MED") setDoctorSelectionTouched(true);
    setReportDetails((details) => ({ ...details, [field]: value }));
  }

  function addProcedure() {
    setAccountData((data) => ({
      ...data,
      procedures: [
        ...data.procedures,
        { originCode: "", code: "", description: "", performedAt: "" },
      ],
    }));
  }

  function removeProcedure(index) {
    setAccountData((data) => ({
      ...data,
      procedures: data.procedures.filter((_, procedureIndex) => procedureIndex !== index),
    }));
  }

  function updateProcedure(index, changes) {
    setDateValidation(null);
    setAccountData((data) => ({
      ...data,
      procedures: data.procedures.map((procedure, procedureIndex) =>
        procedureIndex === index ? { ...procedure, ...changes } : procedure,
      ),
    }));
  }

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
      setHasSavedReport(true);
      setReportDetails(effectiveReportDetails);
      setSavedSnapshot(
        createSavedSnapshot(accountData, effectiveReportDetails, notApplicableUtilizations),
      );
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
      setAccountData(nextAccountData);
      setProcedureAnswers(createInitialProcedureAnswers());
      setNotApplicableUtilizations(createInitialUtilizations());
      setReportDetails(createInitialReportDetails());
      setDoctorSelectionTouched(false);
      setFormVersion((version) => version + 1);
      setHasSavedReport(false);
      setSavedSnapshot(null);
      return true;
    } catch (error) {
      console.error("Erro ao excluir relatório de intercâmbio:", error);
      return false;
    } finally {
      setIsDeleting(false);
    }
  }

  useEffect(() => {
    getInterchangeProcedureOrigins()
      .then(setProcedureOrigins)
      .catch((error) => {
        console.error("Erro ao carregar origens de procedimento:", error);
      });

    let isCurrent = true;
    const loadReportDoctors = () => {
      getInterchangeReportDoctors()
        .then((doctors) => {
          if (isCurrent) setReportDoctors(doctors);
        })
        .catch((error) => {
          console.error("Erro ao carregar médicos auditores:", error);
        });
    };
    const reloadDoctorsWhenVisible = () => {
      if (document.visibilityState === "visible") loadReportDoctors();
    };

    loadReportDoctors();
    window.addEventListener("focus", loadReportDoctors);
    document.addEventListener("visibilitychange", reloadDoctorsWhenVisible);

    return () => {
      isCurrent = false;
      window.removeEventListener("focus", loadReportDoctors);
      document.removeEventListener("visibilitychange", reloadDoctorsWhenVisible);
    };
  }, []);

  useEffect(() => {
    let isCurrent = true;
    async function loadReport() {
      let nextAccountData = EMPTY_ACCOUNT_DATA;
      let savedReport = null;
      if (accountNumber) {
        try {
          savedReport = await getSavedInterchangeReport(auditNumber, accountNumber);
          nextAccountData = savedReport.saved
            ? savedReport.data
            : await getInterchangeReportAccountData(auditNumber, accountNumber, null);
        } catch (error) {
          console.error("Erro ao carregar dados da conta:", error);
        }
      }
      if (!isCurrent) return;

      const nextReportDetails = savedReport?.saved
        ? { ...createInitialReportDetails(), ...(savedReport.data.details || {}) }
        : createInitialReportDetails();
      setAccountData(nextAccountData);
      setReportDetails(nextReportDetails);
      setDoctorSelectionTouched(false);
      setHasSavedReport(Boolean(accountNumber && savedReport?.saved));
      setSavedSnapshot(
        savedReport?.saved
          ? createSavedSnapshot(
              nextAccountData,
              nextReportDetails,
              createUtilizationsFromDetails(nextReportDetails),
            )
          : null,
      );
      setProcedureAnswers(createProcedureAnswersFromDetails(nextReportDetails));
      setNotApplicableUtilizations(createUtilizationsFromDetails(nextReportDetails));
      setFormVersion((version) => version + 1);
      setIsNewForm(true);
    }
    void loadReport();
    return () => {
      isCurrent = false;
    };
  }, [auditNumber, accountNumber]);

  return {
    accountData,
    addProcedure,
    dateValidation,
    deleteReport,
    formVersion,
    hasSavedReport,
    hasUnsavedChanges,
    isDeleting,
    isNewForm,
    isNurse,
    isSaving,
    notApplicableUtilizations,
    procedureAnswers,
    procedureOrigins,
    removeProcedure,
    reportDetails: effectiveReportDetails,
    reportDoctors,
    saveReport,
    setDateValidation,
    setNotApplicableUtilizations,
    setProcedureAnswers,
    updateAccountData,
    updateProcedure,
    updateReportDetail,
    validationMessage,
  };
}
