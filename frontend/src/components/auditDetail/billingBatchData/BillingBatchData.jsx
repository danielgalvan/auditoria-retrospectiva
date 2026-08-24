import "./BillingBatchData.css";

const FIXED_BATCH_DATA = {
  billingDate: "—",
  billingStartDate: "20/08/2026",
  billingEndDate: "25/08/2026",
  phone: "(00) 00000-0000",
  email: "anonimizado@exemplo.local",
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
          label="Dt. faturamento"
          value={FIXED_BATCH_DATA.billingDate}
        />

        <DataRow
          label="Dt. início fat."
          value={FIXED_BATCH_DATA.billingStartDate}
        />

        <DataRow
          label="Dt. fim fat."
          value={FIXED_BATCH_DATA.billingEndDate}
        />

        <DataRow
          label="Telefone"
          value={FIXED_BATCH_DATA.phone}
        />

        <DataRow
          label="E-mail"
          value={FIXED_BATCH_DATA.email}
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
        {value || "Informar Valor"}
      </strong>
    </div>
  );
}

export default BillingBatchData;
