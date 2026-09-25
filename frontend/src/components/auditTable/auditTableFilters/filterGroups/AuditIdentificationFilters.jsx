import { useEffect, useRef } from "react";

import {
  AUDIT_STATUSES,
  PRE_TECHNICAL_AUDIT_STATUS_CODE,
} from "../../../../constants/auditStatuses";
import { FilterField } from "./FilterFields";

function AuditIdentificationFilters({ values, setFilter }) {
  const statusMultiselectRef = useRef(null);
  const statuses = AUDIT_STATUSES.filter(
    (status) => status.code !== PRE_TECHNICAL_AUDIT_STATUS_CODE,
  ).sort((a, b) => a.value.localeCompare(b.value, "pt-BR"));

  useEffect(() => {
    function closeStatusMultiselect(event) {
      if (!statusMultiselectRef.current?.contains(event.target)) {
        statusMultiselectRef.current?.removeAttribute("open");
      }
    }

    function closeOnEscape(event) {
      if (event.key === "Escape") statusMultiselectRef.current?.removeAttribute("open");
    }

    document.addEventListener("mousedown", closeStatusMultiselect);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeStatusMultiselect);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <>
      <FilterField label="Nº auditoria" htmlFor="numeroAuditoria">
        <input
          id="numeroAuditoria"
          value={values.numeroAuditoria}
          placeholder="Ex: 12345"
          onChange={(event) => setFilter("numeroAuditoria", event.target.value)}
        />
      </FilterField>
      <FilterField label="Situação de análise" htmlFor="auditorResponsibility">
        <select
          id="auditorResponsibility"
          value={values.auditorResponsibility}
          onChange={(event) => setFilter("auditorResponsibility", event.target.value)}
        >
          <option value="0">Todas</option>
          <option value="1">Pendentes</option>
          <option value="2">Assumidas</option>
        </select>
      </FilterField>
      <FilterField label="Tipo" htmlFor="tipo">
        <select
          id="tipo"
          value={values.tipo}
          onChange={(event) => setFilter("tipo", event.target.value)}
        >
          <option value="">Todas</option>
          <option value="3">Guia de consulta</option>
          <option value="6">Guia de Honorário Individual</option>
          <option value="5">Guia de Resumo de Internação</option>
          <option value="4">Guia de SP/SADT</option>
          <option value="11">Guia de Tratamento Odontológico</option>
        </select>
      </FilterField>
      <div className="filter-field">
        <label>Situação</label>
        <details ref={statusMultiselectRef} className="status-multiselect">
          <summary>
            {values.situacao.length
              ? `${values.situacao.length} selecionada${values.situacao.length > 1 ? "s" : ""}`
              : "Todas"}
          </summary>
          <div className="status-multiselect-options" role="listbox" aria-label="Situações">
            {statuses.map((status) => (
              <label key={status.code}>
                <input
                  type="checkbox"
                  checked={values.situacao.includes(status.code)}
                  onChange={(event) =>
                    setFilter("situacao", (current) =>
                      event.target.checked
                        ? [...current, status.code]
                        : current.filter((code) => code !== status.code),
                    )
                  }
                />
                {status.value}
              </label>
            ))}
          </div>
        </details>
      </div>
    </>
  );
}

export default AuditIdentificationFilters;
