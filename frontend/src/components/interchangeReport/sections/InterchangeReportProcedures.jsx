import { useEffect, useState } from "react";

import { searchInterchangeProcedures } from "../../../services/interchange/catalogs/interchangeProceduresService";
import { Block } from "./InterchangeReportFields";
import "./InterchangeReportProcedures.css";

export function ProcedureSection({
  analysisData,
  dateValidation,
  origins,
  onAdd,
  onRemove,
  onUpdate,
}) {
  return (
    <Block
      n="3"
      title="Considerações sobre os procedimentos"
      action={
        <button type="button" className="add-procedure" onClick={onAdd}>
          Adicionar procedimento
        </button>
      }
    >
      <div className="report-table-scroll procedure-table-scroll">
        <table>
          <thead>
            <tr>
              <th>Origem do procedimento</th>
              <th>Procedimento</th>
              <th>Data de realização</th>
              <th aria-label="Ações" />
            </tr>
          </thead>
          <tbody>
            {analysisData.procedures.map((procedure, index) => (
              <ProcedureRow
                key={`${procedure.code}-${index}`}
                index={index}
                procedure={procedure}
                origins={origins}
                dateValidation={dateValidation}
                onChange={(changes) => onUpdate(index, changes)}
                onRemove={() => onRemove(index)}
              />
            ))}
          </tbody>
        </table>
      </div>
    </Block>
  );
}

function ProcedureRow({ index, procedure, origins, dateValidation, onChange, onRemove }) {
  const [origin, setOrigin] = useState(procedure.originCode);
  const [search, setSearch] = useState(
    [procedure.code, procedure.description].filter(Boolean).join(" – "),
  );
  const [suggestions, setSuggestions] = useState([]);
  const [isSelected, setIsSelected] = useState(Boolean(procedure.code));

  useEffect(() => {
    const term = search.trim();
    if (!origin || isSelected || term.length < 2) return undefined;
    const timeoutId = window.setTimeout(() => {
      searchInterchangeProcedures(origin, term)
        .then(setSuggestions)
        .catch(() => setSuggestions([]));
    }, 250);
    return () => window.clearTimeout(timeoutId);
  }, [origin, search, isSelected]);

  function selectProcedure(item) {
    setSearch(`${item.code} – ${item.description}`);
    setSuggestions([]);
    setIsSelected(true);
    onChange({ code: item.code, description: item.description });
  }

  return (
    <tr>
      <td>
        <select
          value={origin}
          required
          aria-label="Origem do procedimento"
          onChange={(event) => {
            const nextOrigin = event.target.value;
            setOrigin(nextOrigin);
            setSearch("");
            setSuggestions([]);
            setIsSelected(false);
            onChange({
              originCode: nextOrigin,
              origin: origins.find((item) => item.value === nextOrigin)?.label || "",
              code: "",
              description: "",
            });
          }}
        >
          <option value="">Selecione...</option>
          {origins.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </td>
      <td>
        <div className="interchange-procedure-autocomplete">
          <input
            value={search}
            required
            onChange={(event) => {
              setSearch(event.target.value);
              setIsSelected(false);
              onChange({ code: "", description: "" });
              if (event.target.value.trim().length < 2) setSuggestions([]);
            }}
            placeholder="Código ou descrição"
          />
          {suggestions.length > 0 && (
            <ul>
              {suggestions.map((item) => (
                <li key={item.code}>
                  <button type="button" onClick={() => selectProcedure(item)}>
                    {item.code} – {item.description}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </td>
      <td>
        <input
          id={`procedureDate-${index}`}
          className={`report-date-input${dateValidation?.fieldId === `procedureDate-${index}` ? " report-date-invalid" : ""}`}
          type="date"
          value={procedure.performedAt || ""}
          onChange={(event) => onChange({ performedAt: event.target.value })}
          aria-invalid={dateValidation?.fieldId === `procedureDate-${index}`}
        />
        {dateValidation?.fieldId === `procedureDate-${index}` && (
          <span className="report-field-validation-message">{dateValidation.message}</span>
        )}
      </td>
      <td className="procedure-row-actions">
        <button
          type="button"
          className="remove-procedure"
          onClick={onRemove}
          aria-label="Excluir procedimento"
          title="Excluir procedimento"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13M10 11v5m4-5v5" />
          </svg>
        </button>
      </td>
    </tr>
  );
}
