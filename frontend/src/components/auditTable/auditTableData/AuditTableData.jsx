import './AuditTableData.css';

function AuditTableData({ audits, onAuditDoubleClick }) {
  return (
    <div className="audit-table-container">
      <table className="audit-table">
        <thead>
          <tr>
            <th>Número</th>
            <th>Responsável</th>
            <th>Lote</th>
            <th>Tipo</th>
            <th>Grupo responsável</th>
            <th>Prestador</th>
            <th>Dt. recebimento</th>
            <th>Dt. início</th>
            <th>Dt. fim</th>
            <th>Vl. inicial</th>
            <th>Vl. vigente</th>
            <th>Vl. glosado</th>
            <th>Vl. guias</th>
            <th>Vl. final</th>
            <th>Situação</th>
            <th>Prioridade</th>
            <th>Categoria</th>
            <th>Ações</th>
          </tr>
        </thead>

        <tbody>
          {audits.map((audit) => (
            <tr
              key={audit.number}
              className="audit-table-row"
              onDoubleClick={() => onAuditDoubleClick(audit)}
              title={`Abrir auditoria ${audit.number}`}
            >
              <td>{audit.number}</td>
              <td>{audit.responsible}</td>
              <td>{audit.batch}</td>
              <td>{audit.type}</td>
              <td>{audit.group}</td>
              <td>{audit.provider}</td>
              <td>{audit.receivedDate}</td>
              <td>{audit.startDate}</td>
              <td>{audit.endDate}</td>
              <td className="financial-cell"><CurrencyValue value={audit.estimatedValue} /></td>
              <td className="financial-cell"><CurrencyValue value={audit.currentValue} /></td>
              <td className="financial-cell"><CurrencyValue value={audit.auditedValue} variant="discount" /></td>
              <td className="financial-cell"><CurrencyValue value={audit.guidesValue} /></td>
              <td className="financial-cell"><CurrencyValue value={audit.finalValue} variant="final" /></td>
              <td><span className={`status-badge status-${toClassName(audit.status)}`}>{audit.status}</span></td>
              <td><span className={`priority-badge priority-${toClassName(audit.priority)}`}>{audit.priority}</span></td>
              <td>{audit.category}</td>
              <td>
                <button>👁</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CurrencyValue({ value, variant = "" }) {
  const amount = value.replace("R$ ", "");

  return (
    <span className={`currency-value ${variant}`}>
      <span>R$</span>
      <strong>{amount}</strong>
    </span>
  );
}

function toClassName(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, "-");
}

export default AuditTableData;
