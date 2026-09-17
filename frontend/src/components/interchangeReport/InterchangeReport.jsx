import { useEffect, useRef, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { getInterchangeReportAccountData } from "../../services/interchangeReportAccountDataService";
import { getInterchangeProcedureOrigins } from "../../services/interchangeProcedureOriginsService";
import { searchInterchangeProcedures } from "../../services/interchangeProceduresService";
import { getInterchangeReportDoctors } from "../../services/interchangeReportDoctorsService";
import {
  deleteInterchangeReport,
  getSavedInterchangeReport,
  saveInterchangeReport,
  downloadInterchangeReportPdf,
} from "../../services/interchangeReportInterfaceService";
import AppDialog from "../dialog/AppDialog";
import AuditReadOnlyMessage from "../auditReadOnly/AuditReadOnlyMessage";
import { useAuditEditability } from "../../hooks/useAuditEditability";
import { validateCompleteDateInputs, validateRequiredInputs } from "../../utils/dateInputValidation";
import "./InterchangeReport.css";

const questions = [
  "Procedimento principal realizado foi autorizado?",
  "Houve mudança de procedimento durante o atendimento?",
  "Quimioterápico foi liberado diferente do utilizado?",
  "Alterações de tratamento cirúrgico por adição de procedimento?",
  "Alterações de tratamento cirúrgico por exclusão de procedimento?",
  "Alterações de tratamento cirúrgico por modificação de técnica?",
  "Alterações de tratamento cirúrgico por adição de OPME?",
  "Alterações de tratamento cirúrgico por exclusão de OPME?",
];

const questionFields = [
  ["IE_PROCED_PRINC_AUT", "DT_PROCED_PRINC_AUT", "DS_PROCED_PRINC_AUT"],
  ["IE_ALT_PROCED_ATEND", "DT_ALT_PROCED_ATEND", "DS_ALT_PROCED_ATEND"],
  ["IE_QUIMIO_DIFERENTE_UTIL", "DT_QUIMIO_DIFERENTE_UTIL", "DS_QUIMIO_DIFERENTE_UTIL"],
  ["IE_ALT_CIRURGICO_ADIC_PROC", "DT_ALT_CIRURGICO_ADIC_PROC", "DS_ALT_CIRURGICO_ADIC_PROC"],
  ["IE_ALT_CIRURGICO_EXC_PROC", "DT_ALT_CIRURGICO_EXC_PROC", "DS_ALT_CIRURGICO_EXC_PROC"],
  ["IE_ALT_CIRURGICO_MOD_TEC", "DT_ALT_CIRURGICO_MOD_TEC", "DS_ALT_CIRURGICO_MOD_TEC"],
  ["IE_ALT_CIRURGICO_ADIC_OPME", "DT_ALT_CIRURGICO_ADIC_OPME", "DS_ALT_CIRURGICO_ADIC_OPME"],
  ["IE_ALT_CIRURGICO_EXC_OPME", "DT_ALT_CIRURGICO_EXC_OPME", "DS_ALT_CIRURGICO_EXC_OPME"],
];

const utilizationFields = {
  "Antibióticos": ["IE_ANTIBIOTICO", "DS_ANTIBIOTICO", "DS_ANTIBIOTICO_POSOLOGIA"],
  "Antifúngicos": ["IE_ANTIFUNGICO", "DS_ANTIFUNGICO", "DS_ANTIFUNGICO_POSOLOGIA"],
  "Imunobiológicos": ["IE_IMUNOBIOLOGICO", "DS_IMUNOBIOLOGICO", "DS_IMUNOBIO_POSOLOGIA"],
  "Sangue e derivados": ["IE_SANGUE", "DS_SANGUE", "DS_SANGUE_POSOLOGIA"],
  OPME: ["IE_OPME_PROC", "DS_OPME_PROC", "DS_OPME_PROC_POSOLOGIA"],
  "Nutrição": ["IE_NUTRICAO_PROC", "DS_NUTRICAO_PROC", "DS_NUTRICAO_PROC_POSOLOGIA"],
  "Terapia renal substitutiva": ["IE_TERAPIA_RENAL", "DS_TERAPIA_RENAL", "DS_TERAPIA_RENAL_POSOLOGIA"],
  "Curativos especiais": ["IE_CURATIVO_ESPEC", "DS_CURATIVO_ESPEC", "DS_CURATIVO_ESPEC_POSOLOGIA"],
  Gasoterapia: ["IE_GASOTERAPIA", "DS_GASOTERAPIA", "DS_GASOTERAPIA_POSOLOGIA"],
  Anatomopatológico: ["IE_ANATOMOPATOLOGICO", "DS_ANATOMOPATOLOGICO", "DS_ANATOMOP_POSOLOGIA"],
  "O2 hiperbárico": ["IE_OXIGENIO_HIPER", "DS_OXIGENIO_HIPER", "DS_OXIGENIO_HIPER_POSOLOGIA"],
};

const EMPTY_ACCOUNT_DATA = {
  partialAccount: null,
  periodStart: "",
  periodEnd: "",
  patientName: "",
  requirementNumber: "",
  beneficiaryCode: "",
  patientAge: "",
  admissionAt: "",
  dischargeAt: "",
  procedures: [],
};

function createInitialProcedureAnswers() {
  return Object.fromEntries(
    questions.map((question, index) => [question, index === 0 ? "yes" : "no"]),
  );
}

function createInitialUtilizations() {
  return Object.fromEntries(
    [
      "Antibióticos",
      "Antifúngicos",
      "Imunobiológicos",
      "Sangue e derivados",
      "OPME",
      "Nutrição",
      "Terapia renal substitutiva",
      "Curativos especiais",
      "Gasoterapia",
      "Anatomopatológico",
      "O2 hiperbárico",
    ].map((name) => [name, true]),
  );
}

function createInitialReportDetails() {
  return {
    ...Object.fromEntries(questionFields.map(([field], index) => [field, index === 0 ? "yes" : "no"])),
    ...Object.fromEntries(Object.values(utilizationFields).map(([field]) => [field, "no"])),
  };
}

function createProcedureAnswersFromDetails(details) {
  return Object.fromEntries(questions.map((question, index) => [
    question,
    details[questionFields[index][0]] || (index === 0 ? "yes" : "no"),
  ]));
}

function createUtilizationsFromDetails(details) {
  return Object.fromEntries(Object.entries(utilizationFields).map(([name, [flagField]]) => [
    name,
    details[flagField] !== "yes",
  ]));
}

function createSavedSnapshot(data, details, notApplicableUtilizations) {
  return JSON.stringify({
    partialAccount: Boolean(data.partialAccount),
    periodStart: data.periodStart || "",
    periodEnd: data.periodEnd || "",
    patientName: data.patientName || "",
    requirementNumber: data.requirementNumber || "",
    beneficiaryCode: data.beneficiaryCode || "",
    admissionAt: data.admissionAt || "",
    dischargeAt: data.dischargeAt || "",
    patientAge: data.patientAge || "",
    procedures: (data.procedures || []).map((procedure) => ({
      originCode: String(procedure.originCode || ""),
      code: String(procedure.code || ""),
      description: procedure.description || "",
      performedAt: procedure.performedAt || "",
    })),
    details,
    notApplicableUtilizations,
  });
}

function InterchangeReport() {
  const { auditNumber } = useParams();
  const { search } = useLocation();
  const { isReadOnly } = useAuditEditability(auditNumber);
  const [formVersion, setFormVersion] = useState(0);
  const [isNewForm, setIsNewForm] = useState(false);
  const [accountData, setAccountData] = useState(EMPTY_ACCOUNT_DATA);
  const [procedureOrigins, setProcedureOrigins] = useState([]);
  const [reportDoctors, setReportDoctors] = useState([]);
  const [procedureAnswers, setProcedureAnswers] = useState(createInitialProcedureAnswers);
  const [notApplicableUtilizations, setNotApplicableUtilizations] = useState(createInitialUtilizations);
  const [reportDetails, setReportDetails] = useState(createInitialReportDetails);
  const [isSaving, setIsSaving] = useState(false);
  const [hasSavedReport, setHasSavedReport] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const reportFormRef = useRef(null);
  const [validationMessage, setValidationMessage] = useState("");
  const [dateValidation, setDateValidation] = useState(null);
  const query = new URLSearchParams(search);
  const accountNumber = query.get("nr_seq_conta");
  const hasUnsavedChanges = !hasSavedReport || createSavedSnapshot(
    accountData,
    reportDetails,
    notApplicableUtilizations,
  ) !== savedSnapshot;

  function updateAccountData(field, value) {
    setAccountData((data) => ({ ...data, [field]: value }));
    setDateValidation(null);
  }

  async function saveReport() {
    if (!accountNumber) return;
    if (!validateCompleteDateInputs(reportFormRef.current, (validation) => setDateValidation(validation))) return;
    setDateValidation(null);
    if (!validateRequiredInputs(reportFormRef.current, ({ message }) => setValidationMessage(message))) return;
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
        details: reportDetails,
      });
      setHasSavedReport(true);
      setSavedSnapshot(createSavedSnapshot(accountData, reportDetails, notApplicableUtilizations));
    } catch (error) {
      console.error("Erro ao salvar relatório de intercâmbio:", error);
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteReport() {
    if (!accountNumber) return;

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
      setFormVersion((version) => version + 1);
      setHasSavedReport(false);
      setSavedSnapshot(null);
      setIsDeleteDialogOpen(false);
    } catch (error) {
      console.error("Erro ao excluir relatório de intercâmbio:", error);
    } finally {
      setIsDeleting(false);
    }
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
      procedures: data.procedures.map((procedure, procedureIndex) => (
        procedureIndex === index ? { ...procedure, ...changes } : procedure
      )),
    }));
  }

  useEffect(() => {
    getInterchangeProcedureOrigins()
      .then(setProcedureOrigins)
      .catch((error) => console.error("Erro ao carregar origens de procedimento:", error));
  }, []);

  useEffect(() => {
    getInterchangeReportDoctors()
      .then(setReportDoctors)
      .catch((error) => console.error("Erro ao carregar médicos auditores:", error));
  }, []);

  useEffect(() => {
    // O relatório é aberto como janela filha a partir da auditoria. Não deve
    // permanecer acessível se a janela principal for encerrada ou perder a sessão.
    if (!window.opener) return undefined;

    const closeWhenParentIsUnavailable = () => {
      if (window.opener.closed) {
        window.close();
        return;
      }

      try {
        if (new URL(window.opener.location.href).pathname === "/login") {
          window.close();
        }
      } catch {
        window.close();
      }
    };

    closeWhenParentIsUnavailable();
    const intervalId = window.setInterval(closeWhenParentIsUnavailable, 1000);
    return () => window.clearInterval(intervalId);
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
      setHasSavedReport(Boolean(accountNumber && savedReport?.saved));
      setSavedSnapshot(savedReport?.saved
        ? createSavedSnapshot(
          nextAccountData,
          nextReportDetails,
          createUtilizationsFromDetails(nextReportDetails),
        )
        : null);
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

  return (
    <section className="interchange-report">
      <div className="interchange-report-sticky-header">
      <header className="interchange-report-title">
        <h1>
          Relatório de Intercâmbio – Auditoria nº{" "}
          {String(auditNumber).padStart(4, "0")}
          {accountNumber && <> – Conta nº {accountNumber}</>}
        </h1>
        <AuditReadOnlyMessage isReadOnly={isReadOnly} />
        <div className="interchange-report-header-actions">
          {hasSavedReport && (
            <>
              <button type="button" onClick={() => window.print()}>Imprimir</button>
              <button type="button" onClick={() => downloadInterchangeReportPdf(auditNumber, accountNumber)}>Gerar PDF</button>
            </>
          )}
          {hasSavedReport && (
            <button
              type="button"
              className="delete-report-button"
              onClick={() => setIsDeleteDialogOpen(true)}
              disabled={isDeleting || isReadOnly}
            >
              Excluir
            </button>
          )}
          <button
            type="button"
            className="save-report-button"
            onClick={saveReport}
            disabled={isReadOnly || !isNewForm || isSaving || !accountNumber || !hasUnsavedChanges}
          >
            {isSaving ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </header>
      {validationMessage && <p className="report-validation-message" role="alert">{validationMessage}</p>}
      </div>
      <fieldset ref={reportFormRef} key={formVersion} className="report-readonly" disabled={isReadOnly || !isNewForm}>
        <Block n="1" title="Dados da Conta">
        <Field label="Conta parcial" className="partial-account-field">
          <span className="report-radio-group">
            <label>
              <input
                type="radio"
                name="parcial"
                checked={accountData.partialAccount === true}
                onChange={() => updateAccountData("partialAccount", true)}
              />
              Sim
            </label>
            <label>
              <input
                type="radio"
                name="parcial"
                checked={accountData.partialAccount === false}
                onChange={() => updateAccountData("partialAccount", false)}
              />
              Não
            </label>
          </span>
        </Field>
        <Field label="Período inicial">
          <input id="periodStart" className={`report-date-input${dateValidation?.fieldId === "periodStart" ? " report-date-invalid" : ""}`} type="datetime-local" value={accountData.periodStart} onChange={(event) => updateAccountData("periodStart", event.target.value)} aria-invalid={dateValidation?.fieldId === "periodStart"} />
          {dateValidation?.fieldId === "periodStart" && <span className="report-field-validation-message">{dateValidation.message}</span>}
        </Field>
        <Field label="Período final">
          <input id="periodEnd" className={`report-date-input${dateValidation?.fieldId === "periodEnd" ? " report-date-invalid" : ""}`} type="datetime-local" value={accountData.periodEnd} onChange={(event) => updateAccountData("periodEnd", event.target.value)} aria-invalid={dateValidation?.fieldId === "periodEnd"} />
          {dateValidation?.fieldId === "periodEnd" && <span className="report-field-validation-message">{dateValidation.message}</span>}
        </Field>
        </Block>
        <Block n="2" title="Identificação do Paciente">
        <Field label="Nome">
          <input value={accountData.patientName} onChange={(event) => updateAccountData("patientName", event.target.value)} />
        </Field>
        <Field label="Número de requisição">
          <input value={accountData.requirementNumber} onChange={(event) => updateAccountData("requirementNumber", event.target.value)} />
        </Field>
        <Field label="Cód. beneficiário" hint="Código do beneficiário">
          <input value={accountData.beneficiaryCode} onChange={(event) => updateAccountData("beneficiaryCode", event.target.value)} />
        </Field>
        <Field label="Data de internação">
          <input id="admissionAt" className={`report-date-input${dateValidation?.fieldId === "admissionAt" ? " report-date-invalid" : ""}`} type="datetime-local" value={accountData.admissionAt} onChange={(event) => updateAccountData("admissionAt", event.target.value)} aria-invalid={dateValidation?.fieldId === "admissionAt"} />
          {dateValidation?.fieldId === "admissionAt" && <span className="report-field-validation-message">{dateValidation.message}</span>}
        </Field>
        <Field label="Data de alta">
          <input id="dischargeAt" className={`report-date-input${dateValidation?.fieldId === "dischargeAt" ? " report-date-invalid" : ""}`} type="datetime-local" value={accountData.dischargeAt} onChange={(event) => updateAccountData("dischargeAt", event.target.value)} aria-invalid={dateValidation?.fieldId === "dischargeAt"} />
          {dateValidation?.fieldId === "dischargeAt" && <span className="report-field-validation-message">{dateValidation.message}</span>}
        </Field>
        <Field label="Idade">
          <input value={accountData.patientAge} onChange={(event) => updateAccountData("patientAge", event.target.value)} />
        </Field>
        </Block>
        <Block
          n="3"
          title="Considerações sobre os procedimentos"
          action={<button type="button" className="add-procedure" onClick={addProcedure}>Adicionar procedimento</button>}
        >
        <table>
          <thead>
            <tr>
              <th>Origem do procedimento</th>
              <th>Procedimento</th>
              <th>Data de realização</th>
              <th aria-label="Ações" />
            </tr>
          </thead>
          <tbody>
            {accountData.procedures.map((procedure, index) => (
              <ProcedureRow
                key={`${procedure.code}-${index}`}
                index={index}
                procedure={procedure}
                origins={procedureOrigins}
                dateValidation={dateValidation}
                onChange={(changes) => updateProcedure(index, changes)}
                onRemove={() => removeProcedure(index)}
              />
            ))}
          </tbody>
        </table>
        </Block>
        <Block n="4" title="Informações sobre procedimentos">
        <div className="questions">
          {questions.map((question, index) => {
            const answer = procedureAnswers[question];
            const [answerField, dateField, justificationField] = questionFields[index];
            const justificationRequired = index === 0 ? answer === "no" : answer === "yes";
            const justificationMissing = justificationRequired && !reportDetails[justificationField]?.trim();

            return (
            <article className="procedure-question" key={question}>
              <b className="procedure-question-title">{question}</b>
              <div className="procedure-question-controls">
                <label className="procedure-question-option">
                  <input
                    type="radio"
                    name={question}
                    checked={answer === "yes"}
                    onChange={() => { setProcedureAnswers((answers) => ({ ...answers, [question]: "yes" })); setReportDetails((details) => ({ ...details, [answerField]: "yes" })); }}
                  />
                  Sim
                </label>
                <label className="procedure-question-option">
                  <input
                    type="radio"
                    name={question}
                    checked={answer === "no"}
                    onChange={() => { setProcedureAnswers((answers) => ({ ...answers, [question]: "no" })); setReportDetails((details) => ({ ...details, [answerField]: "no" })); }}
                  />
                  Não
                </label>
                <input
                  id={`questionDate-${index}`}
                  className={`report-date-input procedure-question-date${dateValidation?.fieldId === `questionDate-${index}` ? " report-date-invalid" : ""}`}
                  type="date"
                  value={reportDetails[dateField] || ""}
                  onChange={(event) => {
                    setDateValidation(null);
                    setReportDetails((details) => ({ ...details, [dateField]: event.target.value || null }));
                  }}
                  aria-label="Data"
                  aria-invalid={dateValidation?.fieldId === `questionDate-${index}`}
                />
              </div>
              {dateValidation?.fieldId === `questionDate-${index}` && <span className="report-field-validation-message">{dateValidation.message}</span>}
              <label className={`procedure-question-justification-field${justificationMissing ? " is-required" : ""}`}>
                <span>
                  Justificativa
                  {justificationRequired && <strong>Campo obrigatório</strong>}
                </span>
                <textarea
                  className="procedure-question-justification"
                  placeholder="Informe a justificativa"
                  value={reportDetails[justificationField] || ""}
                  onChange={(event) => setReportDetails((details) => ({ ...details, [justificationField]: event.target.value }))}
                  required={justificationRequired}
                  aria-required={justificationRequired}
                />
              </label>
            </article>
            );
          })}
        </div>
        </Block>
        <Block n="5" title="Considerações sobre a internação" className="report-single-column">
        <Field label="Indicação de internação" className="report-detail-field">
          <LimitedTextarea value={reportDetails.DS_INDICACAO_CLINICA || ""} onChange={(value) => setReportDetails((details) => ({ ...details, DS_INDICACAO_CLINICA: value }))} />
        </Field>
        <Field label="Evolução clínica" className="report-detail-field">
          <LimitedTextarea value={reportDetails.DS_EVOLUCAO_CLINICA || ""} onChange={(value) => setReportDetails((details) => ({ ...details, DS_EVOLUCAO_CLINICA: value }))} />
        </Field>
        <Field
          label="Justificativa para utilização de leito de alto custo, UTI, isolamento, longa permanência"
          className="report-detail-field"
        >
          <LimitedTextarea value={reportDetails.DS_JUSTIFICATIVA || ""} onChange={(value) => setReportDetails((details) => ({ ...details, DS_JUSTIFICATIVA: value }))} />
        </Field>
        </Block>
        <Block n="6" title="Utilizações">
        <table className="utilizations-table">
          <thead>
            <tr>
              <th>Utilizações relevantes</th>
              <th>Descrição / indicação</th>
              <th>Posologia</th>
              <th>Não se aplica</th>
            </tr>
          </thead>
          <tbody>
            {[
              "Antibióticos",
              "Antifúngicos",
              "Imunobiológicos",
              "Sangue e derivados",
              "OPME",
              "Nutrição",
              "Terapia renal substitutiva",
              "Curativos especiais",
              "Gasoterapia",
              "Anatomopatológico",
              "O2 hiperbárico",
            ].map((name) => {
              const isNotApplicable = notApplicableUtilizations[name];
              const [flagField, descriptionField, posologyField] = utilizationFields[name];

              return (
              <tr key={name}>
                <td>{name}</td>
                <td>
                  <input
                    className={!isNotApplicable && !reportDetails[descriptionField]?.trim() ? "utilization-required-input" : ""}
                    placeholder="Descrição / indicação"
                    disabled={isNotApplicable}
                    required={!isNotApplicable}
                    aria-required={!isNotApplicable}
                    value={reportDetails[descriptionField] || ""}
                    onChange={(event) => setReportDetails((details) => ({ ...details, [descriptionField]: event.target.value }))}
                  />
                </td>
                <td>
                  <input
                    className={!isNotApplicable && !reportDetails[posologyField]?.trim() ? "utilization-required-input" : ""}
                    placeholder="Posologia"
                    disabled={isNotApplicable}
                    required={!isNotApplicable}
                    aria-required={!isNotApplicable}
                    value={reportDetails[posologyField] || ""}
                    onChange={(event) => setReportDetails((details) => ({ ...details, [posologyField]: event.target.value }))}
                  />
                </td>
                <td>
                  <input
                    className="utilization-checkbox"
                    type="checkbox"
                    checked={isNotApplicable}
                    onChange={(event) => {
                      const isChecked = event.target.checked;
                      setNotApplicableUtilizations((utilizations) => ({
                        ...utilizations,
                        [name]: isChecked,
                      }));
                      setReportDetails((details) => ({
                        ...details,
                        [flagField]: isChecked ? "no" : "yes",
                      }));
                    }}
                    aria-label={`Não se aplica: ${name}`}
                  />
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
        </Block>
        <Block n="7" title="Auditoria">
        <Field label="Ações de auditoria já executadas" className="report-detail-field">
          <textarea className="report-justification-textarea" placeholder="Descreva as ações de auditoria realizadas..." value={reportDetails.DS_ACAO_AUDITORIA || ""} onChange={(event) => setReportDetails((details) => ({ ...details, DS_ACAO_AUDITORIA: event.target.value }))} />
        </Field>
        </Block>
        <Block n="8" title="Membro da Equipe">
        <Field label="Médico" className="report-detail-field">
          <AuditorDoctorAutocomplete doctors={reportDoctors} value={reportDetails.NR_SEQ_GRUPO_MEMBRO_MED || ""} onChange={(value) => setReportDetails((details) => ({ ...details, NR_SEQ_GRUPO_MEMBRO_MED: value || null }))} />
        </Field>
        </Block>
      </fieldset>
      {isDeleteDialogOpen && (
        <AppDialog
          title="Excluir relatório"
          className="delete-report-dialog"
          footer={(
            <>
              <button type="button" onClick={() => setIsDeleteDialogOpen(false)} disabled={isDeleting}>
                Cancelar
              </button>
              <button type="button" className="confirm-delete-report" onClick={deleteReport} disabled={isDeleting}>
                {isDeleting ? "Excluindo..." : "Excluir"}
              </button>
            </>
          )}
        >
          <p>Excluir este relatório? Os dados salvos serão removidos.</p>
        </AppDialog>
      )}
    </section>
  );
}

function AuditorDoctorAutocomplete({ doctors, value, onChange }) {
  const [search, setSearch] = useState("");
  const [selectedDoctorCode, setSelectedDoctorCode] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const selectedDoctor = doctors.find((doctor) => String(doctor.code) === String(value));
  const displayedSearch = isEditing ? search : selectedDoctor?.name || search;
  const normalizedSearch = displayedSearch.trim().toLocaleLowerCase("pt-BR");
  const suggestions = normalizedSearch.length < 2 || selectedDoctorCode || selectedDoctor
    ? []
    : doctors
      .filter((doctor) => doctor.name.toLocaleLowerCase("pt-BR").includes(normalizedSearch))
      .slice(0, 20);

  function selectDoctor(doctor) {
    setSearch(doctor.name);
    setSelectedDoctorCode(doctor.code);
    setIsEditing(false);
    onChange(doctor.code);
  }

  return (
    <div className="interchange-procedure-autocomplete">
      <input
        value={displayedSearch}
        onChange={(event) => {
          setIsEditing(true);
          setSearch(event.target.value);
          setSelectedDoctorCode("");
        }}
        placeholder="Digite o nome do médico"
        aria-label="Pesquisar médico"
      />
      <input type="hidden" name="nr_seq_grupo_membro_med" value={value || selectedDoctorCode} />
      {suggestions.length > 0 && (
        <ul>
          {suggestions.map((doctor) => (
            <li key={doctor.code}>
              <button type="button" onClick={() => selectDoctor(doctor)}>
                {doctor.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ProcedureRow({ index, procedure, origins, dateValidation, onChange, onRemove }) {
  const [origin, setOrigin] = useState(procedure.originCode);
  const [search, setSearch] = useState(
    [procedure.code, procedure.description].filter(Boolean).join(" – "),
  );
  const [suggestions, setSuggestions] = useState([]);
  const [isSelected, setIsSelected] = useState(Boolean(procedure.code));

  useEffect(() => {
    const term = search.trim();
    if (!origin || isSelected || term.length < 2) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      searchInterchangeProcedures(origin, term)
        .then(setSuggestions)
        .catch(() => setSuggestions([]));
    }, 250);
    return () => window.clearTimeout(timeoutId);
  }, [origin, search, isSelected]);

  function selectProcedure(item) {
    setSearch(`${item.code} – ${item.description}`);
    setSuggestions([]);
    setIsSelected(true);
    onChange({ code: item.code, description: item.description });
  }

  return (
    <tr>
      <td>
        <select
          value={origin}
          required
          onChange={(event) => {
            const nextOrigin = event.target.value;
            setOrigin(nextOrigin);
            setSearch("");
            setSuggestions([]);
            setIsSelected(false);
            onChange({
              originCode: nextOrigin,
              origin: origins.find((item) => item.value === nextOrigin)?.label || "",
              code: "",
              description: "",
            });
          }}
        >
          <option value="">Selecione...</option>
          {origins.map((item) => (
            <option key={item.value} value={item.value}>{item.label}</option>
          ))}
        </select>
      </td>
      <td>
        <div className="interchange-procedure-autocomplete">
          <input
            value={search}
            required
            onChange={(event) => {
              setSearch(event.target.value);
              setIsSelected(false);
              onChange({ code: "", description: "" });
              if (event.target.value.trim().length < 2) setSuggestions([]);
            }}
            placeholder="Código ou descrição"
          />
          {suggestions.length > 0 && (
            <ul>
              {suggestions.map((item) => (
                <li key={item.code}>
                  <button type="button" onClick={() => selectProcedure(item)}>
                    {item.code} – {item.description}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </td>
      <td>
        <input
          id={`procedureDate-${index}`}
          className={`report-date-input${dateValidation?.fieldId === `procedureDate-${index}` ? " report-date-invalid" : ""}`}
          type="date"
          value={procedure.performedAt || ""}
          onChange={(event) => onChange({ performedAt: event.target.value })}
          aria-invalid={dateValidation?.fieldId === `procedureDate-${index}`}
        />
        {dateValidation?.fieldId === `procedureDate-${index}` && <span className="report-field-validation-message">{dateValidation.message}</span>}
      </td>
      <td className="procedure-row-actions">
        <button
          type="button"
          className="remove-procedure"
          onClick={onRemove}
          aria-label="Excluir procedimento"
          title="Excluir procedimento"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13M10 11v5m4-5v5" />
          </svg>
        </button>
      </td>
    </tr>
  );
}

function Block({ n, title, action, children, className = "" }) {
  return (
    <section className={`report-block ${className}`.trim()}>
      <div className="report-block-header">
        <h2>
          <span>{n}</span>
          {title}
        </h2>
        {action}
      </div>
      <div className="report-grid">{children}</div>
    </section>
  );
}
function Field({ label, hint, children, className = "" }) {
  return (
    <label className={className}>
      <small title={hint}>{label}</small>
      {children}
    </label>
  );
}

function LimitedTextarea({ value, onChange }) {

  return (
    <div className="report-character-counter">
      <textarea
        className="report-justification-textarea"
        value={value}
        maxLength={4000}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Máx. 4000 caracteres"
      />
      <small aria-live="polite">{value.length.toLocaleString("pt-BR")} / 4.000 caracteres</small>
    </div>
  );
}

export default InterchangeReport;
