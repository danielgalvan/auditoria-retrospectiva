import AuditDetailDataRow from "../shared/AuditDetailDataRow";
import { displayValue } from "../../../utils/displayValue";

function BeneficiaryData({ data }) {
  return (
    <section className="beneficiary-data detail-card">
      <h2>Dados do beneficiário</h2>

      <div>
        <DataRow label="Beneficiário" value={data?.beneficiary} />

        <DataRow
          label="Nº carteirinha"
          value={data?.cardNumber}
          hint="Número da carteirinha do beneficiário"
        />

        <DataRow label="Idade" value={data?.age} />

        <DataRow label="Sexo" value={data?.gender} />

        <DataRow label="Tipo acomodação" value={data?.accommodationType} />
      </div>
    </section>
  );
}

function DataRow({ label, value, hint }) {
  return (
    <AuditDetailDataRow className="beneficiary-data-row" label={label} hint={hint}>
      <strong>{displayValue(value)}</strong>
    </AuditDetailDataRow>
  );
}

export default BeneficiaryData;
