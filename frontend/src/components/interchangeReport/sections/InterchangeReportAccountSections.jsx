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

export function InterchangeReportAccountSections({
  accountData,
  dateValidation,
  procedureOrigins,
  onAddProcedure,
  onRemoveProcedure,
  onUpdateAccountData,
  onUpdateProcedure,
}) {
  return (
    <>
      <Block n="1" title="Dados da Conta">
        <Field label="Conta parcial" className="partial-account-field">
          <span className="report-radio-group">
            <label>
              <input
                type="radio"
                name="parcial"
                checked={accountData.partialAccount === true}
                onChange={() => onUpdateAccountData("partialAccount", true)}
              />
              Sim
            </label>
            <label>
              <input
                type="radio"
                name="parcial"
                checked={accountData.partialAccount === false}
                onChange={() => onUpdateAccountData("partialAccount", false)}
              />
              Não
            </label>
          </span>
        </Field>
        <Field label="Período inicial">
          <DateField
            id="periodStart"
            value={accountData.periodStart}
            dateValidation={dateValidation}
            onChange={(value) => onUpdateAccountData("periodStart", value)}
          />
        </Field>
        <Field label="Período final">
          <DateField
            id="periodEnd"
            value={accountData.periodEnd}
            dateValidation={dateValidation}
            onChange={(value) => onUpdateAccountData("periodEnd", value)}
          />
        </Field>
      </Block>
      <Block n="2" title="Identificação do Paciente">
        <Field label="Nome">
          <input
            value={accountData.patientName}
            onChange={(event) => onUpdateAccountData("patientName", event.target.value)}
          />
        </Field>
        <Field label="Número de requisição">
          <input
            value={accountData.requirementNumber}
            onChange={(event) => onUpdateAccountData("requirementNumber", event.target.value)}
          />
        </Field>
        <Field label="Cód. beneficiário" hint="Código do beneficiário">
          <input
            value={accountData.beneficiaryCode}
            onChange={(event) => onUpdateAccountData("beneficiaryCode", event.target.value)}
          />
        </Field>
        <Field label="Data de internação">
          <DateField
            id="admissionAt"
            value={accountData.admissionAt}
            dateValidation={dateValidation}
            onChange={(value) => onUpdateAccountData("admissionAt", value)}
          />
        </Field>
        <Field label="Data de alta">
          <DateField
            id="dischargeAt"
            value={accountData.dischargeAt}
            dateValidation={dateValidation}
            onChange={(value) => onUpdateAccountData("dischargeAt", value)}
          />
        </Field>
        <Field label="Idade">
          <input
            value={accountData.patientAge}
            onChange={(event) => onUpdateAccountData("patientAge", event.target.value)}
          />
        </Field>
      </Block>
      <ProcedureSection
        accountData={accountData}
        dateValidation={dateValidation}
        origins={procedureOrigins}
        onAdd={onAddProcedure}
        onRemove={onRemoveProcedure}
        onUpdate={onUpdateProcedure}
      />
    </>
  );
}
