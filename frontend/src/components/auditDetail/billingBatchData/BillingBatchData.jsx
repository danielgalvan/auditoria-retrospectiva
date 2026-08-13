import "./BillingBatchData.css";

function BillingBatchData({ audit }) {
  return (
    <section className="billing-batch-data detail-card">
      <h2>Dados do lote de faturamento</h2>

      <div>
        <DataRow
          label="Número"
          value={audit.batch}
        />

        <DataRow
          label="Prestador"
          value={audit.provider}
        />

        <DataRow
          label="Autorização"
          value={audit.authorization}
        />

        <DataRow
          label="Dt. faturamento"
          value={audit.receivedDate}
        />

        <DataRow
          label="Dt. início fat."
          value={audit.startDate}
        />

        <DataRow
          label="Dt. fim fat."
          value={audit.endDate}
        />

        <DataRow
          label="Telefone"
          value={audit.phone}
        />

        <DataRow
          label="E-mail"
          value={audit.email}
        />

        <DataRow
          label="Usuário cadastro"
          value={audit.registrationUser}
        />
      </div>
    </section>
  );
}

function DataRow({ label, value }) {
  return (
    <div className="billing-batch-data-row">
      <span>{label}</span>

      <strong>
        {value || "Informar Valor"}
      </strong>
    </div>
  );
}

export default BillingBatchData;