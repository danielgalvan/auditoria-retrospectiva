import "./BillingBatchData.css";

function BillingBatchData({ data }) {
  return (
    <section className="billing-batch-data detail-card">
      <h2>Dados do lote de faturamento</h2>

      <div>
        <DataRow
          label="Número"
          value={data?.batchNumber}
          hint="Número do lote de faturamento"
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
          hint="Data de faturamento"
        />

        <DataRow
          label="Dt. início fat."
          value={data?.billingStartDate}
          hint="Data de início do faturamento"
        />

        <DataRow
          label="Dt. fim fat."
          value={data?.billingEndDate}
          hint="Data de fim do faturamento"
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
          value={data?.registrationUser}
        />
      </div>
    </section>
  );
}

function DataRow({ label, value, hint }) {
  return (
    <div className="billing-batch-data-row">
      <span title={hint}>{label}</span>

      <strong>
        {value || "N/A"}
      </strong>
    </div>
  );
}

export default BillingBatchData;
