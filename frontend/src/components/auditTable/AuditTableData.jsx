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
              <td>{audit.estimatedValue}</td>
              <td>{audit.currentValue}</td>
              <td>{audit.auditedValue}</td>
              <td>{audit.guidesValue}</td>
              <td>{audit.finalValue}</td>
              <td>{audit.status}</td>
              <td>{audit.priority}</td>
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

export default AuditTableData;
