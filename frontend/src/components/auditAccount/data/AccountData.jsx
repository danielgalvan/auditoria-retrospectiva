import "./AccountData.css";

function AccountData({ audit }) {
  const value = (key) => audit?.[key] || "Informar Valor";

  return (
    <section className="account-data">
      <h2>Dados da conta</h2>
      <div className="account-data-rows">
        <DataRow label="Nº lote" value={value("batch")} />
        <DataRow label="Tipo guia" value={value("category")} />
        <DataRow label="Valor conta" value={value("currentValue")} />
        <DataRow label="Dt. criação lote" value={value("receivedDate")} />
        <DataRow label="Prestador" value={value("provider")} />
        <DataRow label="Beneficiário" value={value("beneficiary")} />
        <DataRow label="CID principal (prest.)" value="Informar Valor" />
        <DataRow label="CID principal (audit.)" value="+ Inserir CID" accent />
      </div>
    </section>
  );
}

function DataRow({ label, value, accent }) {
  return <div className="account-data-row"><span>{label}</span><strong className={accent ? "accent" : ""}>{value}</strong></div>;
}

export default AccountData;
