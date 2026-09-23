import { useEffect, useRef } from "react";

import { AUDIT_STATUSES } from "../../../constants/auditStatuses";

const PRE_TECHNICAL_STAGE_CODE = "ETAPA_ANTERIOR_AUDITORIA_TECNICA";

export function AuditIdentificationFilters({ values, setFilter }) {
  const statusMultiselectRef = useRef(null);
  const statuses = AUDIT_STATUSES.filter((status) => status.code !== PRE_TECHNICAL_STAGE_CODE).sort(
    (a, b) => a.value.localeCompare(b.value, "pt-BR"),
  );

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

export function AuditBillingFilters({
  values,
  setFilter,
  valueFilters,
  providerAutocomplete,
  providerSelected,
  setProviderSelected,
}) {
  function updateProvider(value) {
    setFilter("prestador", value);
    if (providerAutocomplete) {
      setProviderSelected(false);
      setFilter("codPrestador", "");
      providerAutocomplete.onSearch(value);
    }
  }
  return (
    <>
      <FilterField label="Número do lote" htmlFor="numeroLote">
        <input
          id="numeroLote"
          value={values.numeroLote}
          onChange={(event) => setFilter("numeroLote", event.target.value)}
        />
      </FilterField>
      <FilterField label="Protocolo do lote" htmlFor="protocoloLote">
        <input
          id="protocoloLote"
          value={values.protocoloLote}
          onChange={(event) => setFilter("protocoloLote", event.target.value)}
        />
      </FilterField>
      <FilterField label="Valor para pesquisa" htmlFor="tipoValor">
        <select
          id="tipoValor"
          value={values.tipoValor}
          onChange={(event) => {
            setFilter("tipoValor", event.target.value);
            if (!event.target.value) {
              setFilter("valorOriginalDe", "");
              setFilter("valorOriginalAte", "");
            }
          }}
        >
          <option value="">Nenhum</option>
          {valueFilters.map((value) => (
            <option key={value.id} value={value.id}>
              {value.label}
            </option>
          ))}
        </select>
      </FilterField>
      <FilterField label="De" htmlFor="valorOriginalDe">
        <input
          id="valorOriginalDe"
          inputMode="decimal"
          placeholder="Ex: 1.000,00"
          value={values.valorOriginalDe}
          disabled={!values.tipoValor}
          onChange={(event) => setFilter("valorOriginalDe", event.target.value)}
        />
      </FilterField>
      <FilterField label="Até" htmlFor="valorOriginalAte">
        <input
          id="valorOriginalAte"
          inputMode="decimal"
          placeholder="Ex: 5.000,00"
          value={values.valorOriginalAte}
          disabled={!values.tipoValor}
          onChange={(event) => setFilter("valorOriginalAte", event.target.value)}
        />
      </FilterField>
      <FilterField label="Cód. prestador" htmlFor="codPrestador">
        <input
          id="codPrestador"
          value={values.codPrestador}
          onChange={(event) => setFilter("codPrestador", event.target.value)}
        />
      </FilterField>
      <AutocompleteFilter
        label="Prestador"
        id="prestador"
        value={values.prestador}
        onChange={updateProvider}
        autocomplete={providerAutocomplete}
        selected={providerSelected}
        onSelect={(item) => {
          setFilter("prestador", item.name);
          setFilter("codPrestador", item.id);
          setProviderSelected(true);
          providerAutocomplete.onSelect();
        }}
        emptyMessage="Nenhum prestador encontrado."
      />
    </>
  );
}

export function AuditDateAndBeneficiaryFilters({
  values,
  setFilter,
  dateOptions,
  noneDateValue,
  dateTitles,
  dateValidation,
  clearDateValidation,
  beneficiaryAutocomplete,
  beneficiarySelected,
  setBeneficiarySelected,
  responsibleGroups,
}) {
  function updateBeneficiary(value) {
    setFilter("beneficiario", value);
    if (beneficiaryAutocomplete) {
      setBeneficiarySelected(false);
      setFilter("codBeneficiario", "");
      beneficiaryAutocomplete.onSearch(value);
    }
  }
  return (
    <>
      <FilterField label="Data para pesquisa" htmlFor="dataPesquisa">
        <select
          id="dataPesquisa"
          title={dateTitles[values.dataPesquisa]}
          value={values.dataPesquisa}
          onChange={(event) => {
            setFilter("dataPesquisa", event.target.value);
            if (event.target.value === noneDateValue) {
              setFilter("periodoPesquisa", "");
              setFilter("periodoConta", "");
            }
          }}
        >
          {dateOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </FilterField>
      <DateField
        id="periodoPesquisa"
        label="Período de pesquisa de"
        value={values.periodoPesquisa}
        disabled={values.dataPesquisa === noneDateValue}
        validation={dateValidation}
        onChange={(value) => {
          setFilter("periodoPesquisa", value);
          clearDateValidation();
        }}
      />
      <DateField
        id="periodoConta"
        label="Até"
        value={values.periodoConta}
        min={values.periodoPesquisa}
        disabled={values.dataPesquisa === noneDateValue}
        validation={dateValidation}
        onChange={(value) => {
          setFilter("periodoConta", value);
          clearDateValidation();
        }}
      />
      <FilterField label="Nº carteirinha" htmlFor="codBeneficiario">
        <input
          id="codBeneficiario"
          value={values.codBeneficiario}
          onChange={(event) => setFilter("codBeneficiario", event.target.value)}
        />
      </FilterField>
      <AutocompleteFilter
        label="Beneficiário"
        id="beneficiario"
        value={values.beneficiario}
        onChange={updateBeneficiary}
        autocomplete={beneficiaryAutocomplete}
        selected={beneficiarySelected}
        onSelect={(item) => {
          setFilter("beneficiario", item.name);
          setFilter("codBeneficiario", item.id);
          setBeneficiarySelected(true);
          beneficiaryAutocomplete.onSelect();
        }}
        emptyMessage="Nenhum beneficiário encontrado."
      />
      <FilterField label="Nº guia (operadora)" htmlFor="numeroGuiaOperadora">
        <input
          id="numeroGuiaOperadora"
          value={values.numeroGuiaOperadora}
          onChange={(event) => setFilter("numeroGuiaOperadora", event.target.value)}
        />
      </FilterField>
      <FilterField label="Tipo beneficiário" htmlFor="tipoBeneficiario">
        <select
          id="tipoBeneficiario"
          value={values.tipoBeneficiario}
          onChange={(event) => setFilter("tipoBeneficiario", event.target.value)}
        >
          <option value="">Ambos</option>
          <option value="local">Local</option>
          <option value="interchange">Intercâmbio</option>
        </select>
      </FilterField>
      <FilterField label="Grupo auditor" htmlFor="grupoAuditor">
        <select
          id="grupoAuditor"
          value={values.grupoAuditor}
          onChange={(event) => setFilter("grupoAuditor", event.target.value)}
        >
          <option value="">Todas</option>
          {responsibleGroups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
            </option>
          ))}
        </select>
      </FilterField>
      <label className="manager-user-filter" htmlFor="usuarioGestor">
        <input
          id="usuarioGestor"
          type="checkbox"
          checked={values.usuarioGestor}
          onChange={(event) => setFilter("usuarioGestor", event.target.checked)}
        />
        Usuário gestor
      </label>
    </>
  );
}

function FilterField({ label, htmlFor, children }) {
  return (
    <div className="filter-field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
    </div>
  );
}
function DateField({ id, label, value, min, disabled, validation, onChange }) {
  const invalid = validation?.fieldId === id;
  return (
    <div className="filter-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="date"
        value={value}
        min={min || undefined}
        disabled={disabled}
        className={invalid ? "filter-invalid-input" : ""}
        aria-invalid={invalid}
        onChange={(event) => onChange(event.target.value)}
      />
      {invalid && <span className="filter-validation-message">{validation.message}</span>}
    </div>
  );
}
function AutocompleteFilter({
  label,
  id,
  value,
  onChange,
  autocomplete,
  selected,
  onSelect,
  emptyMessage,
}) {
  return (
    <FilterField label={label} htmlFor={id}>
      <div className="beneficiary-autocomplete">
        <input
          id={id}
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        {autocomplete && !selected && value.trim().length >= 3 && (
          <div
            className="beneficiary-suggestions"
            role="listbox"
            aria-label={`Sugestões de ${label.toLowerCase()}`}
          >
            {autocomplete.isSearching && <span>Buscando {label.toLowerCase()}…</span>}
            {!autocomplete.isSearching &&
              autocomplete.suggestions.map((item) => (
                <button key={item.id} type="button" role="option" onClick={() => onSelect(item)}>
                  {item.name} ({item.id})
                </button>
              ))}
            {!autocomplete.isSearching && autocomplete.suggestions.length === 0 && (
              <span>{emptyMessage}</span>
            )}
          </div>
        )}
      </div>
    </FilterField>
  );
}
