import { useState } from "react";

import AppDialog from "../../dialog/AppDialog";

function formatDays(days) {
  return `${days} ${days === 1 ? "dia" : "dias"}`;
}

function PreviousAttendancesCell({ audit, showComparisonCount = true }) {
  const [isOpen, setIsOpen] = useState(false);
  const attendances = audit.previousAttendances || [];

  if (!attendances.length) {
    return audit.attendanceIntervalDays == null ? "—" : formatDays(audit.attendanceIntervalDays);
  }

  function stopRowActivation(event) {
    event.stopPropagation();
  }

  return (
    <>
      <button
        type="button"
        className="previous-attendances-trigger"
        title="Consultar todos os atendimentos anteriores"
        onClick={(event) => {
          stopRowActivation(event);
          setIsOpen(true);
        }}
        onKeyDown={stopRowActivation}
      >
        {audit.attendanceIntervalDays == null
          ? "Ver histórico"
          : formatDays(audit.attendanceIntervalDays)}{" "}
        {showComparisonCount && (
          <span>
            · {attendances.length} {attendances.length === 1 ? "comparação" : "comparações"}
          </span>
        )}
      </button>
      {isOpen && (
        <div onClick={stopRowActivation} onKeyDown={stopRowActivation}>
          <AppDialog
            title={`Atendimentos anteriores — análise nº ${audit.nrSeqAnalise}`}
            className="previous-attendances-dialog"
            onClose={() => setIsOpen(false)}
            footer={
              <button type="button" onClick={() => setIsOpen(false)}>
                Fechar
              </button>
            }
          >
            <p className="previous-attendances-description">
              Atendimentos anteriores do mesmo prestador e beneficiário, agrupados pela conta atual.
            </p>
            <div className="previous-attendances-table-wrap">
              <table className="previous-attendances-table">
                <thead>
                  <tr>
                    <th>Atendimento atual</th>
                    <th>Atendimento anterior</th>
                    <th>Intervalo</th>
                  </tr>
                </thead>
                <tbody>
                  {attendances.map((attendance, index) => (
                    <tr
                      key={`${attendance.guideNumber || "sem-guia"}-${attendance.attendanceDate}-${index}`}
                    >
                      <td>
                        <strong>
                          Conta {attendance.currentAccountNumber || "—"} · Guia{" "}
                          {attendance.currentGuideNumber || "—"}
                        </strong>
                        <time>
                          {attendance.currentAttendanceDateTime ||
                            attendance.currentAttendanceDate ||
                            "—"}
                        </time>
                      </td>
                      <td>
                        <strong>
                          Conta {attendance.accountNumber || "—"} · Guia{" "}
                          {attendance.guideNumber || "—"}
                          {attendance.analysisNumber
                            ? ` · Análise ${attendance.analysisNumber}`
                            : ""}
                        </strong>
                        <time>
                          {attendance.attendanceDateTime || attendance.attendanceDate || "—"}
                        </time>
                      </td>
                      <td>
                        {attendance.intervalDays == null
                          ? "—"
                          : formatDays(attendance.intervalDays)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AppDialog>
        </div>
      )}
    </>
  );
}

export default PreviousAttendancesCell;
