import { useState } from "react";

function AuditTableFilters({ onFilter }) {
  const [numeroAuditoria, setNumeroAuditoria] = useState("");

  const handleClear = () => {
    setNumeroAuditoria("");
  };

  const handleFilter = () => {
    onFilter({
      numeroAuditoria,
    });
  };

  return (
    <div className="audit-table-filters">
      <div className="filter-field">
        <label htmlFor="numeroAuditoria">Nº Auditoria</label>

        <input
          id="numeroAuditoria"
          type="text"
          value={numeroAuditoria}
          onChange={(event) => setNumeroAuditoria(event.target.value)}
        />
      </div>

      <div className="filter-actions">
        <button type="button" onClick={handleClear}>
          Limpar filtros
        </button>

        <button type="button" onClick={handleFilter}>
          Filtrar
        </button>
      </div>
    </div>
  );
}

export default AuditTableFilters;