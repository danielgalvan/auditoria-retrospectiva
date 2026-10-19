import "./OccurrenceAlert.css";

function OccurrenceAlert({ count = 0, contextLabel = "neste item", onClick }) {
  const occurrenceCount = Number(count) || 0;
  if (occurrenceCount <= 0) return null;

  const recordCount = `${occurrenceCount} ${occurrenceCount === 1 ? "registro" : "registros"}`;
  const label = `${recordCount} de glosa ou ocorrência ${contextLabel}`;

  const icon = (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path d="M10 2.2 1.8 16.4c-.4.7.1 1.5.9 1.5h14.6c.8 0 1.3-.8.9-1.5L10 2.2Z" />
      <path d="M10 7v4.6m0 2.5v.1" />
    </svg>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className="billing-item-occurrence-alert"
        aria-label={`Consultar ${label}`}
        title={`${label}. Clique para consultar.`}
        onClick={(event) => {
          event.stopPropagation();
          onClick();
        }}
      >
        {icon}
      </button>
    );
  }

  return (
    <span className="billing-item-occurrence-alert" role="img" aria-label={label} title={label}>
      {icon}
    </span>
  );
}

export default OccurrenceAlert;
