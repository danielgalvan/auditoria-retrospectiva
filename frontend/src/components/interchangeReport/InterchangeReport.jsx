import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { getInterchangeReportAccountData } from "../../services/interchangeReportAccountDataService";
import { getInterchangeProcedureOrigins } from "../../services/interchangeProcedureOriginsService";
import { searchInterchangeProcedures } from "../../services/interchangeProceduresService";
import { getInterchangeReportDoctors } from "../../services/interchangeReportDoctorsService";
import {
  deleteInterchangeReport,
  getSavedInterchangeReport,
  saveInterchangeReport,
} from "../../services/interchangeReportInterfaceService";
import AppDialog from "../dialog/AppDialog";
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

function InterchangeReport() {
  const { auditNumber } = useParams();
  const { search } = useLocation();
  const [formVersion, setFormVersion] = useState(0);
  const [isNewForm, setIsNewForm] = useState(false);
  const [accountData, setAccountData] = useState(EMPTY_ACCOUNT_DATA);
  const [procedureOrigins, setProcedureOrigins] = useState([]);
  const [reportDoctors, setReportDoctors] = useState([]);
  const [procedureAnswers, setProcedureAnswers] = useState(createInitialProcedureAnswers);
  const [notApplicableUtilizations, setNotApplicableUtilizations] = useState(createInitialUtilizations);
  const [isSaving, setIsSaving] = useState(false);
  const [hasSavedReport, setHasSavedReport] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const query = new URLSearchParams(search);
  const accountNumber = query.get("nr_seq_conta");

  function updateAccountData(field, value) {
    setAccountData((data) => ({ ...data, [field]: value }));
  }

  async function saveReport() {
    if (!accountNumber) return;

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
      });
      setHasSavedReport(true);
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
      setFormVersion((version) => version + 1);
      setHasSavedReport(false);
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
    let isCurrent = true;

    async function loadReport() {
      let nextAccountData = EMPTY_ACCOUNT_DATA;

      if (accountNumber) {
        try {
          const savedReport = await getSavedInterchangeReport(auditNumber, accountNumber);
          setHasSavedReport(savedReport.saved);
          nextAccountData = savedReport.saved
            ? savedReport.data
            : await getInterchangeReportAccountData(auditNumber, accountNumber, null);
        } catch (error) {
          console.error("Erro ao carregar dados da conta:", error);
        }
      }

      if (!isCurrent) return;
      setAccountData(nextAccountData);
      setProcedureAnswers(createInitialProcedureAnswers());
      setNotApplicableUtilizations(createInitialUtilizations());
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
      <header className="interchange-report-title">
        <h1>
          Relatório de Intercâmbio – Auditoria nº{" "}
          {String(auditNumber).padStart(4, "0")}
          {accountNumber && <> – Conta nº {accountNumber}</>}
        </h1>
        <div className="interchange-report-header-actions">
          {hasSavedReport && (
            <button
              type="button"
              className="delete-report-button"
              onClick={() => setIsDeleteDialogOpen(true)}
              disabled={isDeleting}
            >
              Excluir
            </button>
          )}
          <button
            type="button"
            className="save-report-button"
            onClick={saveReport}
            disabled={!isNewForm || isSaving || !accountNumber}
          >
            {isSaving ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </header>
      <fieldset key={formVersion} className="report-readonly" disabled={!isNewForm}>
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
        <Field label="Período — início (data/hora)">
          <input className="report-date-input" type="datetime-local" value={accountData.periodStart} onChange={(event) => updateAccountData("periodStart", event.target.value)} />
        </Field>
        <Field label="Período — fim (data/hora)">
          <input className="report-date-input" type="datetime-local" value={accountData.periodEnd} onChange={(event) => updateAccountData("periodEnd", event.target.value)} />
        </Field>
        </Block>
        <Block n="2" title="Identificação do Paciente">
        <Field label="Nome">
          <input value={accountData.patientName} onChange={(event) => updateAccountData("patientName", event.target.value)} />
        </Field>
        <Field label="Nº requisição">
          <input value={accountData.requirementNumber} onChange={(event) => updateAccountData("requirementNumber", event.target.value)} />
        </Field>
        <Field label="Cód. beneficiário" hint="Código do beneficiário">
          <input value={accountData.beneficiaryCode} onChange={(event) => updateAccountData("beneficiaryCode", event.target.value)} />
        </Field>
        <Field label="Data/hora da internação">
          <input className="report-date-input" type="datetime-local" value={accountData.admissionAt} onChange={(event) => updateAccountData("admissionAt", event.target.value)} />
        </Field>
        <Field label="Data/hora da alta">
          <input className="report-date-input" type="datetime-local" value={accountData.dischargeAt} onChange={(event) => updateAccountData("dischargeAt", event.target.value)} />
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
              <th>Data da realização</th>
              <th aria-label="Ações" />
            </tr>
          </thead>
          <tbody>
            {accountData.procedures.map((procedure, index) => (
              <ProcedureRow
                key={`${procedure.code}-${index}`}
                procedure={procedure}
                origins={procedureOrigins}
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
            const justificationRequired = index === 0 ? answer === "no" : answer === "yes";

            return (
            <article className="procedure-question" key={question}>
              <b className="procedure-question-title">{question}</b>
              <div className="procedure-question-controls">
                <label className="procedure-question-option">
                  <input
                    type="radio"
                    name={question}
                    checked={answer === "yes"}
                    onChange={() => setProcedureAnswers((answers) => ({ ...answers, [question]: "yes" }))}
                  />
                  Sim
                </label>
                <label className="procedure-question-option">
                  <input
                    type="radio"
                    name={question}
                    checked={answer === "no"}
                    onChange={() => setProcedureAnswers((answers) => ({ ...answers, [question]: "no" }))}
                  />
                  Não
                </label>
                <input
                  className="report-date-input procedure-question-date"
                  type="datetime-local"
                  aria-label="Data e tempo cirúrgico"
                />
              </div>
              <label className={`procedure-question-justification-field${justificationRequired ? " is-required" : ""}`}>
                <span>
                  Justificativa
                  {justificationRequired && <strong>Campo obrigatório</strong>}
                </span>
                <textarea
                  className="procedure-question-justification"
                  placeholder="Informe a justificativa"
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
          <LimitedTextarea />
        </Field>
        <Field label="Evolução clínica" className="report-detail-field">
          <LimitedTextarea />
        </Field>
        <Field
          label="Justificativa para utilização de leito de alto custo, UTI, isolamento, longa permanência"
          className="report-detail-field"
        >
          <LimitedTextarea />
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

              return (
              <tr key={name}>
                <td>{name}</td>
                <td>
                  <input
                    className={isNotApplicable ? "" : "utilization-required-input"}
                    placeholder="Descrição / indicação"
                    disabled={isNotApplicable}
                    required={!isNotApplicable}
                    aria-required={!isNotApplicable}
                  />
                </td>
                <td>
                  <input
                    className={isNotApplicable ? "" : "utilization-required-input"}
                    placeholder="Posologia"
                    disabled={isNotApplicable}
                    required={!isNotApplicable}
                    aria-required={!isNotApplicable}
                  />
                </td>
                <td>
                  <input
                    className="utilization-checkbox"
                    type="checkbox"
                    checked={isNotApplicable}
                    onChange={(event) => setNotApplicableUtilizations((utilizations) => ({
                      ...utilizations,
                      [name]: event.target.checked,
                    }))}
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
          <textarea className="report-justification-textarea" placeholder="Descreva as ações de auditoria realizadas..." />
        </Field>
        </Block>
        <Block n="8" title="Membro da Equipe">
        <Field label="Médico" className="report-detail-field">
          <AuditorDoctorAutocomplete doctors={reportDoctors} />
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

function AuditorDoctorAutocomplete({ doctors }) {
  const [search, setSearch] = useState("");
  const [selectedDoctorCode, setSelectedDoctorCode] = useState("");
  const normalizedSearch = search.trim().toLocaleLowerCase("pt-BR");
  const suggestions = normalizedSearch.length < 2 || selectedDoctorCode
    ? []
    : doctors
      .filter((doctor) => doctor.name.toLocaleLowerCase("pt-BR").includes(normalizedSearch))
      .slice(0, 20);

  function selectDoctor(doctor) {
    setSearch(doctor.name);
    setSelectedDoctorCode(doctor.code);
  }

  return (
    <div className="interchange-procedure-autocomplete">
      <input
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setSelectedDoctorCode("");
        }}
        placeholder="Digite o nome do médico"
        aria-label="Pesquisar médico"
      />
      <input type="hidden" name="nr_seq_grupo_membro_med" value={selectedDoctorCode} />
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

function ProcedureRow({ procedure, origins, onRemove }) {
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
  }

  return (
    <tr>
      <td>
        <select
          value={origin}
          onChange={(event) => {
            setOrigin(event.target.value);
            setSearch("");
            setSuggestions([]);
            setIsSelected(false);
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
            onChange={(event) => {
              setSearch(event.target.value);
              setIsSelected(false);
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
      <td><input className="report-date-input" type="date" defaultValue={procedure.performedAt} /></td>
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

function LimitedTextarea() {
  const [value, setValue] = useState("");

  return (
    <div className="report-character-counter">
      <textarea
        className="report-justification-textarea"
        value={value}
        maxLength={4000}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Máx. 4000 caracteres"
      />
      <small aria-live="polite">{value.length.toLocaleString("pt-BR")} / 4.000 caracteres</small>
    </div>
  );
}

export default InterchangeReport;
