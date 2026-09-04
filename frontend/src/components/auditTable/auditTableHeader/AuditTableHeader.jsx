import { useEffect, useRef, useState } from "react";
import { AUDIT_STATUS_LEGENDS } from "../../../constants/auditStatuses";
import "./AuditTableHeader.css";

function AuditTableHeader() {
  const [isLegendOpen, setIsLegendOpen] = useState(false);
  const legendRef = useRef(null);

  useEffect(() => {
    function closeLegend(event) {
      if (!legendRef.current?.contains(event.target)) setIsLegendOpen(false);
    }

    function closeOnEscape(event) {
      if (event.key === "Escape") setIsLegendOpen(false);
    }

    document.addEventListener("mousedown", closeLegend);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeLegend);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <div className="audit-table-header">
      <h4>Auditorias Técnicas</h4>
      <div className="audit-status-legend" ref={legendRef}>
        <button
          type="button"
          className="audit-status-legend-trigger"
          aria-expanded={isLegendOpen}
          aria-controls="audit-status-legend-list"
          onClick={() => setIsLegendOpen((isOpen) => !isOpen)}
        >
          Mostrar legendas
        </button>
        {isLegendOpen && (
          <div id="audit-status-legend-list" className="audit-status-legend-popover" role="dialog" aria-label="Legendas de status">
            <button
              type="button"
              className="audit-status-legend-close"
              aria-label="Fechar legendas"
              onClick={() => setIsLegendOpen(false)}
            >
              ×
            </button>
            <ul>
              {AUDIT_STATUS_LEGENDS.map((status) => (
                <li key={status.value}>
                  <span className="audit-status-legend-indicator" style={{ "--status-color": status.color }} />
                  {status.value}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

export default AuditTableHeader;
