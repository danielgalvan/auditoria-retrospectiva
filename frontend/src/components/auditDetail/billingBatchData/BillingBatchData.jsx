import "./BillingBatchData.css";

const FIXED_BATCH_DATA = {
  registrationUser: "usuario_anonimizado",
};

function BillingBatchData({ data }) {
  return (
    <section className="billing-batch-data detail-card">
      <h2>Dados do lote de faturamento</h2>

      <div>
        <DataRow
          label="Número"
          value={data?.batchNumber}
        />

        <DataRow
          label="Prestador"
          value={data?.provider}
        />

        <DataRow
          label="Autorização"
          value={data?.authorization}
        />

        <DataRow
          label="Fatura"
          value={data?.invoice}
        />

        <DataRow
          label="Dt. faturamento"
          value={data?.billingDate}
        />

        <DataRow
          label="Dt. início fat."
          value={data?.billingStartDate}
        />

        <DataRow
          label="Dt. fim fat."
          value={data?.billingEndDate}
        />

        <DataRow
          label="Telefone"
          value={data?.phone}
        />

        <DataRow
          label="E-mail"
          value={data?.email}
        />

        <DataRow
          label="Usuário cadastro"
          value={FIXED_BATCH_DATA.registrationUser}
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
        {value || "N/A"}
      </strong>
    </div>
  );
}

export default BillingBatchData;
