import { useEffect, useState } from "react";

import { getInterchangeReportAccountData } from "../../../services/interchange/reports/interchangeReportAccountDataService";
import { getInterchangeProcedureOrigins } from "../../../services/interchange/catalogs/interchangeProcedureOriginsService";
import { getInterchangeReportDoctors } from "../../../services/interchange/reports/interchangeReportDoctorsService";
import { getSavedInterchangeReport } from "../../../services/interchange/reports/interchangeReportInterfaceService";
import { useAuthenticatedSessionValue } from "../../../utils/authenticatedSession";
import {
  EMPTY_ACCOUNT_DATA,
  createInitialProcedureAnswers,
  createInitialReportDetails,
  createInitialUtilizations,
  createProcedureAnswersFromDetails,
  createSavedSnapshot,
  createUtilizationsFromDetails,
} from "../interchangeReportConfig";
import { useInterchangeReportPersistence } from "./useInterchangeReportPersistence";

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
  const [hasSavedReport, setHasSavedReport] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(null);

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

  const {
    dateValidation,
    deleteReport,
    isDeleting,
    isSaving,
    saveReport,
    setDateValidation,
    validationMessage,
  } = useInterchangeReportPersistence({
    auditNumber,
    accountNumber,
    accountData,
    effectiveReportDetails,
    notApplicableUtilizations,
    onSaveSuccess: (nextReportDetails, savedAccountData, savedUtilizations) => {
      setHasSavedReport(true);
      setReportDetails(nextReportDetails);
      setSavedSnapshot(createSavedSnapshot(savedAccountData, nextReportDetails, savedUtilizations));
    },
    onDeleteSuccess: (nextAccountData) => {
      setAccountData(nextAccountData);
      setProcedureAnswers(createInitialProcedureAnswers());
      setNotApplicableUtilizations(createInitialUtilizations());
      setReportDetails(createInitialReportDetails());
      setDoctorSelectionTouched(false);
      setFormVersion((version) => version + 1);
      setHasSavedReport(false);
      setSavedSnapshot(null);
    },
  });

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
