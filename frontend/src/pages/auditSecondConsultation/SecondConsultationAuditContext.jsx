import { formatDateTime } from "../../utils/dateTime";
import { displayValue } from "../../utils/displayValue";
import SecondConsultationPreviousAttendances from "./SecondConsultationPreviousAttendances";

function SecondConsultationAuditContext({ previousAttendances, recordState }) {
  return (
    <>
      <SecondConsultationPreviousAttendances previousAttendances={previousAttendances} />

      <section className="second-consultation-sheet__card" aria-labelledby="audit-events-title">
        <h2 id="audit-events-title">Eventos</h2>
        <dl className="second-consultation-sheet__event-summary">
          <div>
            <dt>Solicitados</dt>
            <dd>—</dd>
          </div>
          <div>
            <dt>Realizados</dt>
            <dd>—</dd>
          </div>
        </dl>
      </section>

      <section
        className="second-consultation-sheet__card"
        aria-labelledby="audit-justifications-title"
      >
        <h2 id="audit-justifications-title">Justificativa da 2ª consulta</h2>
        {recordState.status === "loading" ? (
          <p role="status">Carregando justificativas...</p>
        ) : recordState.opinions.length ? (
          <ul className="second-consultation-sheet__opinions">
            {recordState.opinions.map((record, index) => (
              <li key={`${record.accountNumber}-${record.createdAt || "registro"}-${index}`}>
                <header>
                  <strong>Conta {record.accountNumber}</strong>
                  <span>{formatDateTime(record.createdAt)}</span>
                </header>
                <p className="second-consultation-sheet__opinion-meta">
                  Grupo: {displayValue(record.group)} · Auditor: {displayValue(record.auditor)}
                </p>
                <p>{displayValue(record.opinion)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="second-consultation-sheet__empty">
            Nenhum parecer ou justificativa registrado para as contas desta guia.
          </p>
        )}
        {recordState.errors
          .filter((error) => error.startsWith("Justificativas"))
          .map((error) => (
            <p className="second-consultation-sheet__error" role="alert" key={error}>
              {error}
            </p>
          ))}
      </section>
    </>
  );
}

export default SecondConsultationAuditContext;
