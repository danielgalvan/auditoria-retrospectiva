import { Field, Block } from "./InterchangeReportFields";
import { ProcedureSection } from "./InterchangeReportProcedures";

function DateField({ id, value, dateValidation, onChange }) {
  const isInvalid = dateValidation?.fieldId === id;
  return (
    <>
      <input
        id={id}
        className={`report-date-input${isInvalid ? " report-date-invalid" : ""}`}
        type="datetime-local"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={isInvalid}
      />
      {isInvalid && (
        <span className="report-field-validation-message">{dateValidation.message}</span>
      )}
    </>
  );
}

export function InterchangeReportGeneralSections({
  analysisData,
  dateValidation,
  procedureOrigins,
  onAddProcedure,
  onRemoveProcedure,
  onUpdateAnalysisData,
  onUpdateProcedure,
}) {
  return (
    <>
      <Block n="1" title="Dados do Intercâmbio">
        <Field label="Conta parcial" className="partial-account-field">
          <span className="report-radio-group">
            <label>
              <input
                type="radio"
                name="parcial"
                required={analysisData.partialAccount == null}
                checked={analysisData.partialAccount === true}
                onChange={() => onUpdateAnalysisData("partialAccount", true)}
              />
              Sim
            </label>
            <label>
              <input
                type="radio"
                name="parcial"
                required={analysisData.partialAccount == null}
                checked={analysisData.partialAccount === false}
                onChange={() => onUpdateAnalysisData("partialAccount", false)}
              />
              Não
            </label>
          </span>
        </Field>
        <Field label="Período inicial">
          <DateField
            id="periodStart"
            value={analysisData.periodStart}
            dateValidation={dateValidation}
            onChange={(value) => onUpdateAnalysisData("periodStart", value)}
          />
        </Field>
        <Field label="Período final">
          <DateField
            id="periodEnd"
            value={analysisData.periodEnd}
            dateValidation={dateValidation}
            onChange={(value) => onUpdateAnalysisData("periodEnd", value)}
          />
        </Field>
      </Block>
      <Block n="2" title="Identificação do Paciente">
        <Field label="Nome">
          <input
            value={analysisData.patientName}
            onChange={(event) => onUpdateAnalysisData("patientName", event.target.value)}
          />
        </Field>
        <Field label="Número de requisição">
          <input
            value={analysisData.requirementNumber}
            onChange={(event) => onUpdateAnalysisData("requirementNumber", event.target.value)}
          />
        </Field>
        <Field label="Cód. beneficiário" hint="Código do beneficiário">
          <input
            value={analysisData.beneficiaryCode}
            onChange={(event) => onUpdateAnalysisData("beneficiaryCode", event.target.value)}
          />
        </Field>
        <Field label="Data de internação">
          <DateField
            id="admissionAt"
            value={analysisData.admissionAt}
            dateValidation={dateValidation}
            onChange={(value) => onUpdateAnalysisData("admissionAt", value)}
          />
        </Field>
        <Field label="Data de alta">
          <DateField
            id="dischargeAt"
            value={analysisData.dischargeAt}
            dateValidation={dateValidation}
            onChange={(value) => onUpdateAnalysisData("dischargeAt", value)}
          />
        </Field>
        <Field label="Idade">
          <input
            value={analysisData.patientAge}
            onChange={(event) => onUpdateAnalysisData("patientAge", event.target.value)}
          />
        </Field>
      </Block>
      <ProcedureSection
        analysisData={analysisData}
        dateValidation={dateValidation}
        origins={procedureOrigins}
        onAdd={onAddProcedure}
        onRemove={onRemoveProcedure}
        onUpdate={onUpdateProcedure}
      />
    </>
  );
}
