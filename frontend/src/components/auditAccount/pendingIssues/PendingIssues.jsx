import "./PendingIssues.css";

const issues = [
  "Código do procedimento não encontrado na tabela vigente",
  "Quantidade glosada excede quantidade autorizada (guia 88215)",
  "OPM sem nota fiscal anexada (guia 88210)",
];

function PendingIssues() {
  return (
    <aside className="pending-issues">
      <div className="pending-issues-box">
        <h2>⚠&ensp;Pendências (3)</h2>
        <ul>{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>
      </div>
    </aside>
  );
}

export default PendingIssues;
