import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { getInterchangeReportData } from "../../services/interchangeReportDataService";
import { getInterchangeAuthorizedProcedures } from "../../services/interchangeAuthorizedProceduresService";
import "./InterchangeReport.css";

const columns = [
  ["procedureCode", "Cód. procedimento"],
  ["procedureDescription", "Descrição"],
  ["procedureDate", "Dt. procedimento"],
  ["maximumSequence", "Seq. máximo"],
  ["sequence", "Sequência"],
  ["updatedAt", "Dt. atualização"],
  ["username", "Usuário"],
  ["nrecUpdatedAt", "Dt. atualização NREC"],
  ["nrecUsername", "Usuário NREC"],
  ["auditNumber", "Nº auditoria"],
  ["procedureOrigin", "Origem procedimento"],
  ["timezone", "Timezone"],
];

function InterchangeReport() {
  const { auditNumber } = useParams();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [authorizedProcedures, setAuthorizedProcedures] = useState({ columns: [], items: [] });

  useEffect(() => {
    getInterchangeReportData(auditNumber)
      .then(setItems)
      .catch((error) => console.error("Erro ao carregar dados do relatório:", error));
    getInterchangeAuthorizedProcedures(auditNumber)
      .then(setAuthorizedProcedures)
      .catch((error) => console.error("Erro ao carregar procedimentos autorizados e realizados:", error));
  }, [auditNumber]);

  return (
    <section className="interchange-report">
      <header className="interchange-report-header">
        <button type="button" onClick={() => navigate(`/audits/${auditNumber}`)}>
          ← Voltar
        </button>
        <h1>Relatório de Intercâmbio – Auditoria nº {auditNumber}</h1>
      </header>
      <section className="interchange-report-data">
        <h2>Dados do relatório</h2>
        <div className="interchange-report-table-wrapper">
          <table>
            <thead>
              <tr>
                {columns.map(([, label]) => <th key={label}>{label}</th>)}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={`${item.sequence}-${item.procedureCode}`}>
                  {columns.map(([key]) => <td key={key}>{item[key]}</td>)}
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={columns.length}>Nenhum procedimento encontrado.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <section className="interchange-report-data">
        <h2>Procedimentos Autorizados x Realizados</h2>
        <div className="interchange-report-table-wrapper">
          <table>
            <thead>
              <tr>
                {authorizedProcedures.columns.map((column) => (
                  <th key={column.key}>{column.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {authorizedProcedures.items.map((item) => (
                <tr key={item.nr_sequencia}>
                  {authorizedProcedures.columns.map((column) => (
                    <td key={column.key}>{item[column.key]}</td>
                  ))}
                </tr>
              ))}
              {authorizedProcedures.items.length === 0 && (
                <tr>
                  <td colSpan={Math.max(authorizedProcedures.columns.length, 1)}>
                    Nenhum procedimento autorizado ou realizado encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}

export default InterchangeReport;
