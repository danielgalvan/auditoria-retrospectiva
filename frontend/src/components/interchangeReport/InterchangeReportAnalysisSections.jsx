import { useState } from "react";

import { Block, Field, LimitedTextarea } from "./InterchangeReportFields";
import {
  QUESTION_FIELDS,
  QUESTIONS,
  UTILIZATION_FIELDS,
  UTILIZATION_NAMES,
} from "./interchangeReportConfig";

export function InterchangeReportAnalysisSections({
  dateValidation,
  notApplicableUtilizations,
  procedureAnswers,
  reportDetails,
  reportDoctors,
  onDateValidationClear,
  onNotApplicableUtilizationsChange,
  onProcedureAnswersChange,
  onReportDetailChange,
}) {
  return (
    <>
      <ProcedureQuestions
        dateValidation={dateValidation}
        procedureAnswers={procedureAnswers}
        reportDetails={reportDetails}
        onDateValidationClear={onDateValidationClear}
        onProcedureAnswersChange={onProcedureAnswersChange}
        onReportDetailChange={onReportDetailChange}
      />
      <Block n="5" title="Considerações sobre a internação" className="report-single-column">
        <Field label="Indicação de internação" className="report-detail-field">
          <LimitedTextarea
            value={reportDetails.DS_INDICACAO_CLINICA || ""}
            onChange={(value) => onReportDetailChange("DS_INDICACAO_CLINICA", value)}
          />
        </Field>
        <Field label="Evolução clínica" className="report-detail-field">
          <LimitedTextarea
            value={reportDetails.DS_EVOLUCAO_CLINICA || ""}
            onChange={(value) => onReportDetailChange("DS_EVOLUCAO_CLINICA", value)}
          />
        </Field>
        <Field
          label="Justificativa para utilização de leito de alto custo, UTI, isolamento, longa permanência"
          className="report-detail-field"
        >
          <LimitedTextarea
            value={reportDetails.DS_JUSTIFICATIVA || ""}
            onChange={(value) => onReportDetailChange("DS_JUSTIFICATIVA", value)}
          />
        </Field>
      </Block>
      <UtilizationSection
        notApplicableUtilizations={notApplicableUtilizations}
        reportDetails={reportDetails}
        onNotApplicableUtilizationsChange={onNotApplicableUtilizationsChange}
        onReportDetailChange={onReportDetailChange}
      />
      <Block n="7" title="Auditoria">
        <Field label="Ações de auditoria já executadas" className="report-detail-field">
          <textarea
            className="report-justification-textarea"
            placeholder="Descreva as ações de auditoria realizadas..."
            value={reportDetails.DS_ACAO_AUDITORIA || ""}
            onChange={(event) => onReportDetailChange("DS_ACAO_AUDITORIA", event.target.value)}
          />
        </Field>
      </Block>
      <Block n="8" title="Membro da Equipe">
        <Field label="Médico" className="report-detail-field">
          <AuditorDoctorAutocomplete
            doctors={reportDoctors}
            value={reportDetails.NR_SEQ_GRUPO_MEMBRO_MED || ""}
            onChange={(value) => onReportDetailChange("NR_SEQ_GRUPO_MEMBRO_MED", value || null)}
          />
        </Field>
      </Block>
    </>
  );
}

function ProcedureQuestions({
  dateValidation,
  procedureAnswers,
  reportDetails,
  onDateValidationClear,
  onProcedureAnswersChange,
  onReportDetailChange,
}) {
  return (
    <Block n="4" title="Informações sobre procedimentos">
      <div className="questions">
        {QUESTIONS.map((question, index) => {
          const answer = procedureAnswers[question];
          const [answerField, dateField, justificationField] = QUESTION_FIELDS[index];
          const justificationRequired = index === 0 ? answer === "no" : answer === "yes";
          const justificationMissing =
            justificationRequired && !reportDetails[justificationField]?.trim();
          const dateId = `questionDate-${index}`;
          return (
            <article className="procedure-question" key={question}>
              <b className="procedure-question-title">{question}</b>
              <div className="procedure-question-controls">
                {["yes", "no"].map((value) => (
                  <label className="procedure-question-option" key={value}>
                    <input
                      type="radio"
                      name={question}
                      checked={answer === value}
                      onChange={() => {
                        onProcedureAnswersChange((answers) => ({ ...answers, [question]: value }));
                        onReportDetailChange(answerField, value);
                      }}
                    />
                    {value === "yes" ? "Sim" : "Não"}
                  </label>
                ))}
                <input
                  id={dateId}
                  className={`report-date-input procedure-question-date${dateValidation?.fieldId === dateId ? " report-date-invalid" : ""}`}
                  type="date"
                  value={reportDetails[dateField] || ""}
                  onChange={(event) => {
                    onDateValidationClear();
                    onReportDetailChange(dateField, event.target.value || null);
                  }}
                  aria-label="Data"
                  aria-invalid={dateValidation?.fieldId === dateId}
                />
              </div>
              {dateValidation?.fieldId === dateId && (
                <span className="report-field-validation-message">{dateValidation.message}</span>
              )}
              <label
                className={`procedure-question-justification-field${justificationMissing ? " is-required" : ""}`}
              >
                <span>
                  Justificativa{justificationRequired && <strong>Campo obrigatório</strong>}
                </span>
                <textarea
                  className="procedure-question-justification"
                  placeholder="Informe a justificativa"
                  value={reportDetails[justificationField] || ""}
                  onChange={(event) => onReportDetailChange(justificationField, event.target.value)}
                  required={justificationRequired}
                  aria-required={justificationRequired}
                />
              </label>
            </article>
          );
        })}
      </div>
    </Block>
  );
}

function UtilizationSection({
  notApplicableUtilizations,
  reportDetails,
  onNotApplicableUtilizationsChange,
  onReportDetailChange,
}) {
  return (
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
          {UTILIZATION_NAMES.map((name) => {
            const isNotApplicable = notApplicableUtilizations[name];
            const [flagField, descriptionField, posologyField] = UTILIZATION_FIELDS[name];
            return (
              <tr key={name}>
                <td>{name}</td>
                <td>
                  <input
                    className={
                      !isNotApplicable && !reportDetails[descriptionField]?.trim()
                        ? "utilization-required-input"
                        : ""
                    }
                    placeholder="Descrição / indicação"
                    disabled={isNotApplicable}
                    required={!isNotApplicable}
                    aria-required={!isNotApplicable}
                    value={reportDetails[descriptionField] || ""}
                    onChange={(event) => onReportDetailChange(descriptionField, event.target.value)}
                  />
                </td>
                <td>
                  <input
                    className={
                      !isNotApplicable && !reportDetails[posologyField]?.trim()
                        ? "utilization-required-input"
                        : ""
                    }
                    placeholder="Posologia"
                    disabled={isNotApplicable}
                    required={!isNotApplicable}
                    aria-required={!isNotApplicable}
                    value={reportDetails[posologyField] || ""}
                    onChange={(event) => onReportDetailChange(posologyField, event.target.value)}
                  />
                </td>
                <td>
                  <input
                    className="utilization-checkbox"
                    type="checkbox"
                    checked={isNotApplicable}
                    onChange={(event) => {
                      const isChecked = event.target.checked;
                      onNotApplicableUtilizationsChange((utilizations) => ({
                        ...utilizations,
                        [name]: isChecked,
                      }));
                      onReportDetailChange(flagField, isChecked ? "no" : "yes");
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
  );
}

function AuditorDoctorAutocomplete({ doctors, value, onChange }) {
  const [search, setSearch] = useState("");
  const [selectedDoctorCode, setSelectedDoctorCode] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const selectedDoctor = doctors.find((doctor) => String(doctor.code) === String(value));
  const displayedSearch = isEditing ? search : selectedDoctor?.name || search;
  const normalizedSearch = displayedSearch.trim().toLocaleLowerCase("pt-BR");
  const suggestions =
    normalizedSearch.length < 2 || selectedDoctorCode || selectedDoctor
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
