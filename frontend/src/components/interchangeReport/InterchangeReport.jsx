import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import {
  deleteInterchangeReportData,
  getInterchangeReportData,
} from "../../services/interchangeReportDataService";
import { getInterchangeAuthorizedProcedures } from "../../services/interchangeAuthorizedProceduresService";
import ConfirmationDialog from "../dialog/ConfirmationDialog";
import "./InterchangeReport.css";

const columns = [
  ["procedureCode", "Código"],
  ["procedureDescription", "Procedimento"],
  ["procedureDate", "Data realização"],
];

function InterchangeReport() {
  const { auditNumber } = useParams();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [authorizedProcedures, setAuthorizedProcedures] = useState({ columns: [], items: [] });
  const [selectedSequence, setSelectedSequence] = useState(null);
  const [isDeleteConfirmationOpen, setIsDeleteConfirmationOpen] = useState(false);
  const [deletingSequence, setDeletingSequence] = useState(null);

  useEffect(() => {
    getInterchangeReportData(auditNumber)
      .then(setItems)
      .catch((error) => console.error("Erro ao carregar dados do relatório:", error));
    getInterchangeAuthorizedProcedures(auditNumber)
      .then(setAuthorizedProcedures)
      .catch((error) => console.error("Erro ao carregar procedimentos autorizados e realizados:", error));
  }, [auditNumber]);

  async function handleDelete() {
    if (selectedSequence === null) return;

    setDeletingSequence(selectedSequence);
    try {
      await deleteInterchangeReportData(auditNumber, selectedSequence);
      setItems((currentItems) => currentItems.filter((item) => item.sequence !== String(selectedSequence)));
      setSelectedSequence(null);
      setIsDeleteConfirmationOpen(false);
    } catch (error) {
      console.error("Erro ao excluir procedimento do relatório:", error);
    } finally {
      setDeletingSequence(null);
    }
  }

  return (
    <section className="interchange-report">
      <header className="interchange-report-header">
        <button type="button" onClick={() => navigate(`/audits/${auditNumber}`)}>
          ← Voltar
        </button>
        <h1>Relatório de Intercâmbio – Auditoria nº {auditNumber}</h1>
      </header>
      <section className="interchange-report-data">
        <div className="interchange-report-data-header">
          <h2>Dados do relatório</h2>
          <div className="interchange-report-data-actions">
            <button
              type="button"
              onClick={() => navigate(`/audits/${auditNumber}/interchange-report/new`)}
            >
              Adicionar
            </button>
            <button
              type="button"
              disabled={selectedSequence === null || deletingSequence !== null}
              onClick={() => navigate(`/audits/${auditNumber}/interchange-report/${selectedSequence}`)}
            >
              Editar
            </button>
            <button
              className="interchange-report-delete"
              type="button"
              disabled={selectedSequence === null || deletingSequence !== null}
              onClick={() => setIsDeleteConfirmationOpen(true)}
            >
              {deletingSequence !== null ? "Excluindo..." : "Excluir"}
            </button>
          </div>
        </div>
        <div className="interchange-report-table-wrapper">
          <table>
            <thead>
              <tr>
                {columns.map(([, label]) => <th key={label}>{label}</th>)}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  key={`${item.sequence}-${item.procedureCode}`}
                  className={selectedSequence === item.sequence ? "is-selected" : ""}
                  onClick={() => setSelectedSequence(item.sequence)}
                >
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
      {isDeleteConfirmationOpen && (
        <ConfirmationDialog
          title="Confirmar exclusão"
          message="Excluir este procedimento do relatório?"
          isConfirming={deletingSequence !== null}
          onConfirm={handleDelete}
          onCancel={() => setIsDeleteConfirmationOpen(false)}
        />
      )}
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
