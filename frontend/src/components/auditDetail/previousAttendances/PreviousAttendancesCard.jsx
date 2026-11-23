import "./PreviousAttendancesCard.css";

function PreviousAttendancesCard({ audit }) {
  const attendances = Array.isArray(audit?.previousAttendances) ? audit.previousAttendances : [];

  if (!attendances.length) return null;

  return (
    <section className="previous-attendances-card detail-card">
      <h2>Consultas anteriores</h2>
      <p>Atendimentos anteriores do mesmo prestador e beneficiário, agrupados pela conta atual.</p>
      <div className="previous-attendances-card__table-wrap">
        <table>
          <thead>
            <tr>
              <th>Conta atual</th>
              <th>Guia atual</th>
              <th>Atendimento atual</th>
              <th>Conta anterior</th>
              <th>Guia anterior</th>
              <th>Atendimento anterior</th>
              <th>Intervalo</th>
              <th>Análise anterior</th>
            </tr>
          </thead>
          <tbody>
            {attendances.map((attendance, index) => (
              <tr
                key={`${attendance.guideNumber || "sem-guia"}-${attendance.attendanceDate}-${index}`}
              >
                <td>{attendance.currentAccountNumber || "—"}</td>
                <td>{attendance.currentGuideNumber || "—"}</td>
                <td>
                  {attendance.currentAttendanceDateTime || attendance.currentAttendanceDate || "—"}
                </td>
                <td>{attendance.accountNumber || "—"}</td>
                <td>{attendance.guideNumber || "—"}</td>
                <td>{attendance.attendanceDateTime || attendance.attendanceDate || "—"}</td>
                <td>{attendance.intervalDays == null ? "—" : `${attendance.intervalDays} dias`}</td>
                <td>{attendance.analysisNumber || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default PreviousAttendancesCard;
