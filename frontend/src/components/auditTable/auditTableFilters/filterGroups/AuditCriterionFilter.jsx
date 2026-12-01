import { FilterField } from "./FilterFields";

function AuditCriterionFilter({ criteria = [], value, onChange, loading = false }) {
  return (
    <FilterField label="Critério de auditoria" htmlFor="criterioAuditoria">
      <select
        id="criterioAuditoria"
        value={value}
        disabled={loading || criteria.length === 0}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">
          {loading
            ? "Carregando critérios…"
            : criteria.length
              ? "Todos"
              : "Nenhum critério vigente"}
        </option>
        {criteria.map((criterion) => (
          <option key={criterion.sequence} value={criterion.sequence}>
            {criterion.name}
          </option>
        ))}
      </select>
    </FilterField>
  );
}

export default AuditCriterionFilter;
