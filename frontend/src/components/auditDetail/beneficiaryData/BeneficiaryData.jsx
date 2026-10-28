import AuditDetailDataRow from "../shared/AuditDetailDataRow";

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

        <DataRow label="Sexo" value={data?.gender} emptyValue="N/A" />

        <DataRow label="Tipo acomodação" value={data?.accommodationType} emptyValue="N/A" />
      </div>
    </section>
  );
}

function DataRow({ label, value, hint, emptyValue = "Informar Valor" }) {
  return (
    <AuditDetailDataRow className="beneficiary-data-row" label={label} hint={hint}>
      <strong>{value || emptyValue}</strong>
    </AuditDetailDataRow>
  );
}

export default BeneficiaryData;
