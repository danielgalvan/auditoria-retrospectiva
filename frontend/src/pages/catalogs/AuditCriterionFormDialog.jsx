import { useEffect, useState } from "react";

import AppDialog from "../../components/dialog/AppDialog";
import { searchAuditCriterionProcedures } from "../../services/admin/catalogs/auditCriteriaService";

function makeEmptyForm() {
  const today = new Date();
  const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return {
    name: "",
    ruleType: "V",
    validFrom: todayValue,
    validTo: "",
    valueType: "C",
    operator: "LT",
    minimumValue: "",
    maximumValue: "",
    procedureLogic: "O",
    procedures: [],
  };
}

function getInitialForm(criterion) {
  if (!criterion) return makeEmptyForm();
  return {
    name: criterion.name,
    ruleType: criterion.ruleType,
    validFrom: criterion.validFrom?.slice(0, 10) || "",
    validTo: criterion.validTo?.slice(0, 10) || "",
    valueType: criterion.valueType || "C",
    operator: criterion.operator || "LT",
    minimumValue: criterion.minimumValue ?? "",
    maximumValue: criterion.maximumValue ?? "",
    procedureLogic: criterion.procedureLogic || "O",
    procedures: criterion.procedures || [],
  };
}

function AuditCriterionFormDialog({ criterion, saving, onClose, onSave }) {
  const [form, setForm] = useState(() => getInitialForm(criterion));
  const [term, setTerm] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (form.ruleType !== "P" || term.trim().length < 2) {
      return undefined;
    }
    let active = true;
    const timeout = window.setTimeout(() => {
      setSearching(true);
      searchAuditCriterionProcedures(term.trim())
        .then((items) => {
          if (active) setSuggestions(items);
        })
        .catch((searchError) => {
          if (active) setError(searchError.message);
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [form.ruleType, term]);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function addProcedure(procedure) {
    setForm((current) => {
      const exists = current.procedures.some(
        (item) => item.origin === procedure.origin && item.code === procedure.code,
      );
      return exists ? current : { ...current, procedures: [...current.procedures, procedure] };
    });
    setTerm("");
    setSuggestions([]);
  }

  function removeProcedure(procedure) {
    setForm((current) => ({
      ...current,
      procedures: current.procedures.filter(
        (item) => item.origin !== procedure.origin || item.code !== procedure.code,
      ),
    }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    try {
      await onSave({
        name: form.name.trim(),
        rule_type: form.ruleType,
        valid_from: form.validFrom,
        valid_to: form.validTo || null,
        value_type: form.ruleType === "V" ? form.valueType : null,
        operator: form.ruleType === "V" ? form.operator : null,
        minimum_value:
          form.ruleType === "V" && form.minimumValue !== "" ? Number(form.minimumValue) : null,
        maximum_value:
          form.ruleType === "V" && form.operator === "BT" && form.maximumValue !== ""
            ? Number(form.maximumValue)
            : null,
        procedures: form.ruleType === "P" ? form.procedures : [],
        ...(form.ruleType === "P" ? { procedure_logic: form.procedureLogic } : {}),
      });
    } catch (saveError) {
      setError(saveError.message);
    }
  }

  return (
    <AppDialog
      title={criterion ? "Editar critério de auditoria" : "Novo critério de auditoria"}
      className="audit-criterion-dialog"
      onClose={saving ? undefined : onClose}
      footer={
        <>
          <button type="button" className="button-secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <button
            type="submit"
            form="audit-criterion-form"
            className="is-primary"
            disabled={saving}
          >
            {saving ? "Salvando..." : "Salvar"}
          </button>
        </>
      }
    >
      <form id="audit-criterion-form" className="audit-criterion-form" onSubmit={submit}>
        <label>
          Nome
          <input
            value={form.name}
            maxLength={120}
            required
            onChange={(event) => update("name", event.target.value)}
          />
        </label>
        <div className="audit-criterion-fields">
          <label>
            Início da vigência
            <input
              type="date"
              value={form.validFrom}
              required
              onChange={(event) => update("validFrom", event.target.value)}
            />
          </label>
          <label>
            Fim da vigência
            <input
              type="date"
              value={form.validTo}
              min={form.validFrom}
              onChange={(event) => update("validTo", event.target.value)}
            />
          </label>
          <label>
            Tipo de critério
            <select
              value={form.ruleType}
              onChange={(event) => {
                update("ruleType", event.target.value);
                setSuggestions([]);
              }}
            >
              <option value="V">Faixa de valores</option>
              <option value="P">Procedimentos</option>
            </select>
          </label>
        </div>

        {form.ruleType === "V" ? (
          <div className="audit-criterion-fields">
            <label>
              Tipo de valor
              <select
                value={form.valueType}
                onChange={(event) => update("valueType", event.target.value)}
              >
                <option value="C">Calculado</option>
                <option value="L">Liberado</option>
              </select>
            </label>
            <label>
              Regra
              <select
                value={form.operator}
                onChange={(event) => update("operator", event.target.value)}
              >
                <option value="LT">Menor que</option>
                <option value="EQ">Igual</option>
                <option value="GT">Maior que</option>
                <option value="BT">Entre</option>
              </select>
            </label>
            <label>
              {form.operator === "BT" ? "Valor mínimo" : "Valor"}
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={form.minimumValue}
                onChange={(event) => update("minimumValue", event.target.value)}
              />
            </label>
            {form.operator === "BT" && (
              <label>
                Valor máximo
                <input
                  type="number"
                  min={form.minimumValue || 0}
                  step="0.01"
                  required
                  value={form.maximumValue}
                  onChange={(event) => update("maximumValue", event.target.value)}
                />
              </label>
            )}
          </div>
        ) : (
          <div className="audit-criterion-procedure-section">
            <label>
              Combinação dos procedimentos
              <select
                value={form.procedureLogic}
                onChange={(event) => update("procedureLogic", event.target.value)}
              >
                <option value="O">Qualquer procedimento (OU)</option>
                <option value="E">Todos os procedimentos (E)</option>
              </select>
            </label>
            <label>
              Buscar procedimento por código ou descrição
              <input
                value={term}
                onChange={(event) => {
                  setTerm(event.target.value);
                  setSuggestions([]);
                }}
              />
            </label>
            {searching && <p role="status">Buscando procedimentos...</p>}
            {suggestions.length > 0 && (
              <ul
                className="audit-criterion-suggestions"
                role="listbox"
                aria-label="Procedimentos encontrados"
              >
                {suggestions.map((procedure) => (
                  <li key={`${procedure.origin}:${procedure.code}`}>
                    <button type="button" onClick={() => addProcedure(procedure)}>
                      <strong>{procedure.code}</strong> · {procedure.description} (
                      {procedure.originDescription})
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <ul
              className="audit-criterion-selected-procedures"
              aria-label="Procedimentos selecionados"
            >
              {form.procedures.map((procedure) => (
                <li key={`${procedure.origin}:${procedure.code}`}>
                  <span>
                    {procedure.code} · {procedure.description} (
                    {procedure.originDescription || procedure.origin})
                  </span>
                  <button
                    type="button"
                    className="audit-criteria-button audit-criterion-remove-procedure"
                    aria-label={`Remover procedimento ${procedure.code}`}
                    onClick={() => removeProcedure(procedure)}
                  >
                    Remover
                  </button>
                </li>
              ))}
            </ul>
            <small>
              {form.procedureLogic === "E"
                ? "O critério corresponde quando todos os procedimentos selecionados estiverem nas contas da análise."
                : "O critério corresponde quando qualquer procedimento selecionado estiver nas contas da análise."}
            </small>
          </div>
        )}
        {error && (
          <p className="audit-criteria-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </AppDialog>
  );
}

export default AuditCriterionFormDialog;
