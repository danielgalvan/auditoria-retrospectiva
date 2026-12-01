import AuditDetailDataRow from "../shared/AuditDetailDataRow";
import { displayValue } from "../../../utils/displayValue";

function BillingBatchData({ data, guideAuthorizations }) {
  const accounts = Array.isArray(data?.accountCooperators) ? data.accountCooperators : [];

  return (
    <section className="billing-batch-data detail-card">
      <h2>Dados do lote de faturamento</h2>

      <div>
        <DataRow label="Lote de análise" value={data?.batchNumber} hint="Lote de análise" />

        <DataRow label="Protocolo" value={data?.protocol} />

        <DataRow label="Guia" value={data?.guideNumber} />

        {Array.isArray(guideAuthorizations) && (
          <DataRow
            label="Autorização por guia"
            value={guideAuthorizations
              .map(
                (guide) =>
                  `Guia ${guide.guideNumber || "—"}: ${guide.authorization || "—"} (Requisição: ${guide.requestNumber || "—"})`,
              )
              .join("; ")}
          />
        )}

        <DataRow label="Prestador" value={data?.provider} />

        {accounts.length ? (
          accounts.map((account) => (
            <DataRow
              key={account.accountNumber}
              label={`Cooperado — Conta ${account.accountNumber} · Guia ${account.guideNumber || "—"}`}
              value={
                account.cooperatorStatus === "ambiguous"
                  ? "Vínculo de cooperado ambíguo"
                  : account.cooperators.join(", ")
              }
            />
          ))
        ) : (
          <DataRow label="Cooperado" />
        )}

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
