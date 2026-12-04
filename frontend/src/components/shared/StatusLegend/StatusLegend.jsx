import { useId, useRef, useState } from "react";
import useDismissablePopover from "../../../hooks/useDismissablePopover";

import "../StandardButton.css";
import "./StatusLegend.css";

function normalizeStatuses(statuses) {
  if (Array.isArray(statuses)) {
    return statuses.map((status) => ({
      key: status.code || status.value,
      label: status.label || status.value,
      color: status.color,
    }));
  }

  return Object.entries(statuses).map(([key, status]) => ({
    key,
    label: status.label,
    color: status.color,
  }));
}

function StatusLegend({ statuses, ariaLabel = "Legendas de status" }) {
  const [isOpen, setIsOpen] = useState(false);
  const legendRef = useRef(null);
  const listId = useId();
  const items = normalizeStatuses(statuses);

  useDismissablePopover(legendRef, isOpen, setIsOpen);

  return (
    <div className="status-legend" ref={legendRef}>
      <button
        type="button"
        className="standard-button"
        aria-expanded={isOpen}
        aria-controls={listId}
        onClick={() => setIsOpen((open) => !open)}
      >
        Mostrar legendas
      </button>
      {isOpen && (
        <div id={listId} className="status-legend-popover" role="dialog" aria-label={ariaLabel}>
          <button
            className="status-legend-close"
            type="button"
            aria-label="Fechar legendas"
            onClick={() => setIsOpen(false)}
          >
            ×
          </button>
          <ul>
            {items.map((status) => (
              <li key={status.key}>
                <span
                  className="status-legend-indicator"
                  style={{ "--status-color": status.color }}
                />
                {status.label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default StatusLegend;
