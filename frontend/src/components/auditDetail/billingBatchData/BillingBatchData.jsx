import AuditDetailDataRow from "../shared/AuditDetailDataRow";
import { displayValue } from "../../../utils/displayValue";

function BillingBatchData({ data }) {
  return (
    <section className="billing-batch-data detail-card">
      <h2>Dados do lote de faturamento</h2>

      <div>
        <DataRow label="Lote de análise" value={data?.batchNumber} hint="Lote de análise" />

        <DataRow label="Protocolo" value={data?.protocol} />

        <DataRow label="Guia" value={data?.guideNumber} />

        <DataRow label="Prestador" value={data?.provider} />

        <DataRow label="Fatura" value={data?.invoice} />

        <DataRow label="Dt. faturamento" value={data?.billingDate} hint="Data de faturamento" />

        <DataRow label="Telefone" value={data?.phone} />

        <DataRow label="E-mail" value={data?.email} />
      </div>
    </section>
  );
}

function DataRow({ label, value, hint }) {
  return (
    <AuditDetailDataRow className="billing-batch-data-row" label={label} hint={hint}>
      <strong>{displayValue(value)}</strong>
    </AuditDetailDataRow>
  );
}

export default BillingBatchData;
