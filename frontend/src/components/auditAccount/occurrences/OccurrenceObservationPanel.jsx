import { useEffect, useState } from "react";

import { getAuditOccurrenceObservation } from "../../../services/audit/observations/auditOccurrencesService";

function OccurrenceObservationPanel({ auditNumber, accountNumber, itemContext, occurrence }) {
  const [details, setDetails] = useState(null);
  const occurrenceId = occurrence?.id ? String(occurrence.id) : "";
  const detailsKey = `${auditNumber || ""}:${accountNumber || ""}:${occurrenceId}`;

  useEffect(() => {
    if (!occurrenceId || !auditNumber || !accountNumber) return undefined;

    let active = true;

    getAuditOccurrenceObservation(auditNumber, accountNumber, occurrenceId, itemContext)
      .then((response) => {
        if (active) setDetails({ detailsKey, status: "loaded", ...response });
      })
      .catch((error) => {
        if (active) {
          setDetails({
            detailsKey,
            status: "error",
            error: error.message || "Não foi possível carregar os detalhes.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [accountNumber, auditNumber, detailsKey, itemContext, occurrence, occurrenceId]);

  const currentDetails = details?.detailsKey === detailsKey ? details : { status: "loading" };

  return (
    <section className="audit-occurrence-details" aria-label="Detalhes da glosa ou ocorrência">
      <h3>Detalhes do registro</h3>
      {!occurrence && (
        <p className="audit-occurrence-details__empty">
          Selecione uma glosa ou ocorrência à esquerda.
        </p>
      )}

      {occurrence && currentDetails.status === "loading" && (
        <p className="audit-occurrence-details__message" role="status">
          Carregando observação e documentação...
        </p>
      )}
      {occurrence && currentDetails.status === "error" && (
        <p className="audit-occurrence-details__error" role="alert">
          {currentDetails.error}
        </p>
      )}
      {occurrence && currentDetails.status === "loaded" && (
        <>
          <DetailSection
            title="Observação da glosa/ocorrência"
            value={currentDetails.observation}
          />
          <DetailSection
            title="Documentação do cliente"
            value={currentDetails.clientDocumentation}
          />
        </>
      )}
    </section>
  );
}

function DetailSection({ title, value }) {
  return (
    <section className="audit-occurrence-details__section">
      <h4>{title}</h4>
      <div className="audit-occurrence-details__value">
        {value?.trim() ? value : <span>Não informada.</span>}
      </div>
    </section>
  );
}

export default OccurrenceObservationPanel;
