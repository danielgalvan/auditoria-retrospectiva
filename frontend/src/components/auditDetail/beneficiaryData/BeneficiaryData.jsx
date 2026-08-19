import "./BeneficiaryData.css";

function BeneficiaryData({ audit }) {
  return (
    <section className="beneficiary-data detail-card">
      <h2>Dados do beneficiário</h2>

      <div>
        <DataRow
          label="Beneficiário"
          value={audit.beneficiary}
        />

        <DataRow
          label="Cód. beneficiário"
          value={audit.codBeneficiario}
          hint="Código do beneficiário"
        />

        <DataRow
          label="Idade"
          value={audit.age}
        />

        <DataRow
          label="Sexo"
          value={audit.gender}
        />

        <DataRow
          label="Tipo acomodação"
          value={audit.accommodationType}
        />
      </div>
    </section>
  );
}

function DataRow({ label, value, hint }) {
  return (
    <div className="beneficiary-data-row">
      <span title={hint}>{label}</span>

      <strong>
        {value || "Informar Valor"}
      </strong>
    </div>
  );
}

export default BeneficiaryData;
