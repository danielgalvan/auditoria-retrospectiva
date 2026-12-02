import { displayValue } from "../../utils/displayValue";
import SummaryItem from "./SecondConsultationSummaryItem";

function formatCurrency(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return displayValue(value);
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(amount);
}

export default function SecondConsultationPreviousAttendances({ previousAttendances }) {
  return (
    <section
      className="second-consultation-sheet__card"
      aria-labelledby="previous-attendances-title"
    >
      <h2 id="previous-attendances-title">Dados das consultas anteriores</h2>
      {previousAttendances.length ? (
        <ul className="second-consultation-sheet__previous-list">
          {previousAttendances.map((item, index) => {
            const previousProcedures = item.procedures || [];
            const cid = [item.cidCode, item.cidDescription].filter(Boolean).join(" - ");
            const summaryDetails = [
              { label: "Guia", value: item.guideNumber },
              { label: "Conta", value: item.accountNumber },
              { label: "Análise", value: item.analysisNumber },
              { label: "Protocolo", value: item.protocolNumber },
              { label: "Médico executor", value: item.executorName },
              { label: "CID", value: cid || "—" },
              {
                label: "Data",
                value: item.attendanceDateTime || item.attendanceDate,
              },
              { label: "Guia do prestador", value: item.providerGuideCode },
              {
                label: "Guia TISS do prestador",
                value: item.providerTissGuideNumber,
              },
              {
                label: "Guia TISS da operadora",
                value: item.operatorTissGuideNumber,
              },
            ];

            return (
              <li
                className="second-consultation-sheet__previous-item"
                key={
                  String(item.currentAccountNumber) + ":" + String(item.accountNumber) + ":" + index
                }
              >
                <dl className="second-consultation-sheet__previous-summary">
                  {summaryDetails.map((detail) => (
                    <SummaryItem key={detail.label} label={detail.label} value={detail.value} />
                  ))}
                </dl>
                <table
                  className="second-consultation-sheet__previous-procedures"
                  aria-label={`Procedimentos da guia ${displayValue(item.guideNumber)}`}
                >
                  <thead>
                    <tr>
                      <th>Evento</th>
                      <th>Valor liberado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previousProcedures.length ? (
                      previousProcedures.map((procedure, procedureIndex) => (
                        <tr key={`${procedure.code || "procedimento"}-${procedureIndex}`}>
                          <td>
                            <strong>{displayValue(procedure.code)}</strong>
                            {procedure.description ? ` — ${procedure.description}` : ""}
                          </td>
                          <td>
                            {procedure.releasedAmount == null
                              ? "—"
                              : formatCurrency(procedure.releasedAmount)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td>—</td>
                        <td>—</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="second-consultation-sheet__empty">
          Nenhum atendimento anterior correspondente foi encontrado.
        </p>
      )}
    </section>
  );
}
