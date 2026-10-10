import { Block } from "./InterchangeReportFields";
import { QUESTION_FIELDS, QUESTIONS } from "../interchangeReportConfig";
import "./InterchangeReportProcedureQuestions.css";

export default function InterchangeReportProcedureQuestions({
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
