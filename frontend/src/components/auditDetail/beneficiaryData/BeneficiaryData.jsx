import "./BeneficiaryData.css";

function BeneficiaryData({ data }) {
  return (
    <section className="beneficiary-data detail-card">
      <h2>Dados do beneficiário</h2>

      <div>
        <DataRow
          label="Beneficiário"
          value={data?.beneficiary}
        />

        <DataRow
          label="Cód. beneficiário"
          value={data?.codBeneficiario}
          hint="Código do beneficiário"
        />

        <DataRow
          label="Idade"
          value={data?.age}
        />

        <DataRow
          label="Sexo"
          value={data?.gender}
          emptyValue="N/A"
        />

        <DataRow
          label="Tipo acomodação"
          value={data?.accommodationType}
          emptyValue="N/A"
        />
      </div>
    </section>
  );
}

function DataRow({ label, value, hint, emptyValue = "Informar Valor" }) {
  return (
    <div className="beneficiary-data-row">
      <span title={hint}>{label}</span>

      <strong>
        {value || emptyValue}
      </strong>
    </div>
  );
}

export default BeneficiaryData;
