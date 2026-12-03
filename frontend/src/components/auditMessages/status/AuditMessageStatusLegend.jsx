import "./AuditMessageStatusLegend.css";
import { useRef, useState } from "react";
import useDismissablePopover from "../../../hooks/useDismissablePopover";
import { MESSAGE_STATUS_LEGENDS } from "./auditMessageStatusConfig";

export function AuditMessageStatusIndicator({ status }) {
  const definition = MESSAGE_STATUS_LEGENDS.find((item) => item.code === status);
  const label = definition?.label || "—";

  return (
    <span
      className="audit-message-status-indicator"
      style={{ "--message-status-color": definition?.color || "#a4a4a4" }}
      title={label}
      aria-label={label}
    />
  );
}

function AuditMessageStatusLegend() {
  const [isOpen, setIsOpen] = useState(false);
  const legendRef = useRef(null);

  useDismissablePopover(legendRef, isOpen, setIsOpen);

  return (
    <div className="audit-message-status-legend" ref={legendRef}>
      <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen((open) => !open)}>
        Mostrar legendas
      </button>
      {isOpen && (
        <div
          className="audit-message-status-popover"
          role="dialog"
          aria-label="Legendas de status de mensagem"
        >
          <button
            type="button"
            className="audit-message-status-close"
            aria-label="Fechar legendas"
            onClick={() => setIsOpen(false)}
          >
            ×
          </button>
          <ul>
            {MESSAGE_STATUS_LEGENDS.map((status) => (
              <li key={status.code}>
                <AuditMessageStatusIndicator status={status.code} />
                {status.label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default AuditMessageStatusLegend;
