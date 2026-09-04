import { useEffect, useRef, useState } from "react";
import { AUDIT_STATUSES } from "../../../constants/auditStatuses";
import { validateCompleteDateInputs } from "../../../utils/dateInputValidation";
import "./AuditTableFilters.css";

function AuditTableFilters({
  onFilter,
  isSearching,
  searchOnClear = true,
  dateOptions = DEFAULT_DATE_OPTIONS,
  noneDateValue = "",
  defaultDateValue = noneDateValue,
  defaultDateFrom = "",
  defaultDateTo = "",
  beneficiaryAutocomplete = null,
  providerAutocomplete = null,
  responsibleGroups = [],
  initialFilters = null,
}) {
  const filtersDialogRef = useRef(null);
  const filtersRef = useRef(null);
  const [isFiltersOpen, setIsFiltersOpen] = useState(true);
  const [isSummaryDialogOpen, setIsSummaryDialogOpen] = useState(false);
  const [closeFilterAutomatically, setCloseFilterAutomatically] = useState(true);
  const [numeroAuditoria, setNumeroAuditoria] = useState(initialFilters?.numeroAuditoria || "");
  const [auditorResponsibility, setAuditorResponsibility] = useState(initialFilters?.auditorResponsibility || "0");
  const [tipo, setTipo] = useState(initialFilters?.tipo || "");
  const [situacao, setSituacao] = useState(initialFilters?.situacao || []);
  const [numeroLote, setNumeroLote] = useState(initialFilters?.numeroLote || "");
  const [valorOriginalDe, setValorOriginalDe] = useState(initialFilters?.valorOriginalDe || "");
  const [valorOriginalAte, setValorOriginalAte] = useState(initialFilters?.valorOriginalAte || "");
  const [tipoValor, setTipoValor] = useState(initialFilters?.tipoValor || "");
  const [protocoloLote, setProtocoloLote] = useState(initialFilters?.protocoloLote || "");
  const [codPrestador, setCodPrestador] = useState(initialFilters?.codPrestador || "");
  const [prestador, setPrestador] = useState(initialFilters?.prestador || "");
  const [dataPesquisa, setDataPesquisa] = useState(initialFilters?.dataPesquisa ?? defaultDateValue);
  const [periodoPesquisa, setPeriodoPesquisa] = useState(initialFilters?.periodoPesquisa ?? defaultDateFrom);
  const [codBeneficiario, setCodBeneficiario] = useState(initialFilters?.codBeneficiario || "");
  const [beneficiario, setBeneficiario] = useState(initialFilters?.beneficiario || "");
  const [periodoConta, setPeriodoConta] = useState(initialFilters?.periodoConta ?? defaultDateTo);
  const [beneficiarySelected, setBeneficiarySelected] = useState(false);
  const [providerSelected, setProviderSelected] = useState(false);
  const [grupoAuditor, setGrupoAuditor] = useState(initialFilters?.grupoAuditor || "");
  const [tipoBeneficiario, setTipoBeneficiario] = useState(initialFilters?.tipoBeneficiario || "");
  const [numeroGuiaOperadora, setNumeroGuiaOperadora] = useState(initialFilters?.numeroGuiaOperadora || "");
  const [dateValidation, setDateValidation] = useState(null);

  const activeFilters = [
    ["Nº auditoria", numeroAuditoria],
    [
      "Situação de análise",
      { "0": "", "1": "Pendentes", "2": "Assumidas" }[auditorResponsibility],
    ],
    ["Tipo", tipo],
    ["Situação", AUDIT_STATUSES.filter((status) => situacao.includes(status.code)).map((status) => status.value).join(", ")],
    ["Número do lote", numeroLote],
    ["Valor para pesquisa", VALUE_FILTERS.find((value) => value.id === tipoValor)?.label || ""],
    ["Valor — De", valorOriginalDe],
    ["Valor — Até", valorOriginalAte],
    ["Protocolo do lote", protocoloLote],
    ["Cód. prestador", codPrestador],
    ["Prestador", prestador],
    ["Período de pesquisa de", formatDate(periodoPesquisa)],
    ["Até", formatDate(periodoConta)],
    ["Cód. beneficiário", codBeneficiario],
    ["Beneficiário", beneficiario],
    ["Tipo beneficiário", { local: "Local", interchange: "Intercâmbio" }[tipoBeneficiario] || ""],
    ["Nº guia (operadora)", numeroGuiaOperadora],
  ].filter(([, value]) => value);

  const visibleFilters = activeFilters.slice(0, 3);
  const hiddenFiltersCount = activeFilters.length - visibleFilters.length;
  const sortedAuditStatuses = [...AUDIT_STATUSES].sort((first, second) => (
    first.value.localeCompare(second.value, "pt-BR")
  ));

  useEffect(() => {
    const dialog = filtersDialogRef.current;

    if (!dialog) return undefined;

    if (isSummaryDialogOpen) {
      dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }

    const handleClose = () => setIsSummaryDialogOpen(false);
    dialog.addEventListener("close", handleClose);

    return () => dialog.removeEventListener("close", handleClose);
  }, [isSummaryDialogOpen]);

  const handleClear = async () => {
    setNumeroAuditoria("");
    setAuditorResponsibility("0");
    setTipo("");
    setSituacao([]);
    setNumeroLote("");
    setValorOriginalDe("");
    setValorOriginalAte("");
    setTipoValor("");
    setProtocoloLote("");
    setCodPrestador("");
    setPrestador("");
    setDataPesquisa(defaultDateValue);
    setPeriodoPesquisa(defaultDateFrom);
    setCodBeneficiario("");
    setBeneficiario("");
    setPeriodoConta(defaultDateTo);
    setGrupoAuditor("");
    setTipoBeneficiario("");
    setNumeroGuiaOperadora("");

    const clearedFilters = {
      numeroAuditoria: "",
      auditorResponsibility: "0",
      tipo: "",
      situacao: [],
      numeroLote: "",
      valorOriginalDe: "",
      valorOriginalAte: "",
      tipoValor: "",
      protocoloLote: "",
      codPrestador: "",
      prestador: "",
      dataPesquisa: defaultDateValue,
      periodoPesquisa: defaultDateFrom,
      codBeneficiario: "",
      beneficiario: "",
      periodoConta: defaultDateTo,
      grupoAuditor: "",
      tipoBeneficiario: "",
      numeroGuiaOperadora: "",
    };

    if (searchOnClear) {
      await onFilter(clearedFilters);
    }
  };

  const handleFilter = async () => {
    if (!validateCompleteDateInputs(filtersRef.current, setDateValidation)) return;
    setDateValidation(null);

    const wasSuccessful = await onFilter({
      numeroAuditoria,
      auditorResponsibility,
      tipo,
      situacao,
      numeroLote,
      valorOriginalDe,
      valorOriginalAte,
      tipoValor,
      protocoloLote,
      codPrestador,
      prestador,
      dataPesquisa,
      periodoPesquisa,
      codBeneficiario,
      beneficiario,
      periodoConta,
      grupoAuditor,
      tipoBeneficiario,
      numeroGuiaOperadora,
    });

    if (wasSuccessful && closeFilterAutomatically) {
      setIsFiltersOpen(false);
    }
  };

  return (
    <section className="card-container audit-filters-card" aria-label="Filtros de auditoria">
      <div className="filters-panel-header">
        <div>
          <h2>Filtros</h2>
          {!isFiltersOpen && (
            <span className="filters-summary-count">
              {activeFilters.length === 0
                ? "Nenhum filtro selecionado"
                : `${activeFilters.length} filtro${activeFilters.length > 1 ? "s" : ""} selecionado${activeFilters.length > 1 ? "s" : ""}`}
            </span>
          )}
        </div>

        <div className="filters-panel-actions">
          <label className="automatic-close-option" htmlFor="closeFilterAutomatically">
            <input
              id="closeFilterAutomatically"
              type="checkbox"
              checked={closeFilterAutomatically}
              onChange={(event) => setCloseFilterAutomatically(event.target.checked)}
            />
            Fechar filtro automaticamente
          </label>

          <button
            className="filters-toggle"
            type="button"
            onClick={() => setIsFiltersOpen((isOpen) => !isOpen)}
            aria-expanded={isFiltersOpen}
          >
            {isFiltersOpen ? "Ocultar filtros" : "Abrir filtros"}
          </button>
        </div>
      </div>

      {isFiltersOpen ? (
        <div className="audit-table-filters" ref={filtersRef}>
          <div className="filter-field">
        <label htmlFor="numeroAuditoria" title="Número da auditoria">Nº auditoria</label>
        <input
          id="numeroAuditoria"
          type="text"
          placeholder="Ex: 12345"
          value={numeroAuditoria}
          onChange={(event) => setNumeroAuditoria(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="auditorResponsibility">Situação de análise</label>
        <select
          id="auditorResponsibility"
          value={auditorResponsibility}
          onChange={(event) => setAuditorResponsibility(event.target.value)}
        >
          <option value="0">Todas</option>
          <option value="1">Pendentes</option>
          <option value="2">Assumidas</option>
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="tipo">Tipo</label>
        <select
          id="tipo"
          aria-label="Tipo"
          value={tipo}
          onChange={(event) => setTipo(event.target.value)}
        >
          <option value="">Todas</option>
          <option value="3">Guia de consulta</option>
          <option value="6">Guia de Honorário Individual</option>
          <option value="5">Guia de Resumo de Internação</option>
          <option value="4">Guia de SP/SADT</option>
          <option value="11">Guia de Tratamento Odontológico</option>
        </select>
      </div>

      <div className="filter-field">
        <label>Situação</label>
        <details className="status-multiselect">
          <summary>
            {situacao.length === 0
              ? "Todas"
              : `${situacao.length} selecionada${situacao.length > 1 ? "s" : ""}`}
          </summary>
          <div className="status-multiselect-options" role="listbox" aria-label="Situações">
            {sortedAuditStatuses.map((status) => (
              <label key={status.code}>
                <input
                  type="checkbox"
                  checked={situacao.includes(status.code)}
                  onChange={(event) => setSituacao((current) => (
                    event.target.checked
                      ? [...current, status.code]
                      : current.filter((code) => code !== status.code)
                  ))}
                />
                {status.value}
              </label>
            ))}
          </div>
        </details>
      </div>

      <div className="filter-field">
        <label htmlFor="numeroLote">Número do lote</label>
        <input
          id="numeroLote"
          type="text"
          value={numeroLote}
          onChange={(event) => setNumeroLote(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="protocoloLote">Protocolo do lote</label>
        <input
          id="protocoloLote"
          type="text"
          value={protocoloLote}
          onChange={(event) => setProtocoloLote(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="tipoValor">Valor para pesquisa</label>
          <select
            id="tipoValor"
            aria-label="Valor para pesquisa"
            value={tipoValor}
          onChange={(event) => {
            const value = event.target.value;
            setTipoValor(value);
            if (!value) {
              setValorOriginalDe("");
              setValorOriginalAte("");
            }
          }}
        >
          <option value="">Nenhum</option>
          {VALUE_FILTERS.map((value) => (
            <option key={value.id} value={value.id}>{value.label}</option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="valorOriginalDe" title="Valor inicial da faixa de pesquisa">De</label>
          <input
            id="valorOriginalDe"
            aria-label="De"
          type="text"
          inputMode="decimal"
          placeholder="Ex: 1.000,00"
          value={valorOriginalDe}
          disabled={!tipoValor}
          onChange={(event) => setValorOriginalDe(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="valorOriginalAte" title="Valor final da faixa de pesquisa">Até</label>
          <input
            id="valorOriginalAte"
            aria-label="Até"
          type="text"
          inputMode="decimal"
          placeholder="Ex: 5.000,00"
          value={valorOriginalAte}
          disabled={!tipoValor}
          onChange={(event) => setValorOriginalAte(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="codPrestador" title="Código do prestador">
          Cód. prestador
        </label>
        <input
          id="codPrestador"
          type="text"
          value={codPrestador}
          onChange={(event) => setCodPrestador(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="prestador">
          Prestador
        </label>
        <div className="beneficiary-autocomplete">
          <input
            id="prestador"
            type="text"
            autoComplete="off"
            value={prestador}
            onChange={(event) => {
              const value = event.target.value;
              setPrestador(value);
              if (providerAutocomplete) {
                setProviderSelected(false);
                setCodPrestador("");
                providerAutocomplete.onSearch(value);
              }
            }}
          />
          {providerAutocomplete && !providerSelected && prestador.trim().length >= 3 && (
            <div className="beneficiary-suggestions" role="listbox" aria-label="Sugestões de prestador">
              {providerAutocomplete.isSearching && <span>Buscando prestadores…</span>}
              {!providerAutocomplete.isSearching && providerAutocomplete.suggestions.map((provider) => (
                <button
                  key={provider.id}
                  type="button"
                  role="option"
                  onClick={() => {
                    setPrestador(provider.name);
                    setCodPrestador(provider.id);
                    setProviderSelected(true);
                    providerAutocomplete.onSelect();
                  }}
                >
                  {provider.name} ({provider.id})
                </button>
              ))}
              {!providerAutocomplete.isSearching && providerAutocomplete.suggestions.length === 0 && (
                <span>Nenhum prestador encontrado.</span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="filter-field">
        <label htmlFor="dataPesquisa">Data para pesquisa</label>
        <select
          id="dataPesquisa"
          title={DATE_OPTION_TITLES[dataPesquisa] || "Data para pesquisa"}
          value={dataPesquisa}
          onChange={(event) => {
            const selectedDate = event.target.value;
            setDataPesquisa(selectedDate);

            if (selectedDate === noneDateValue) {
              setPeriodoPesquisa("");
              setPeriodoConta("");
            }
          }}
        >
          {dateOptions.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="periodoPesquisa">Período de pesquisa de</label>
        <input
          id="periodoPesquisa"
          type="date"
          value={periodoPesquisa}
          disabled={dataPesquisa === noneDateValue}
          className={dateValidation?.fieldId === "periodoPesquisa" ? "filter-invalid-input" : ""}
          aria-invalid={dateValidation?.fieldId === "periodoPesquisa"}
          onChange={(event) => {
            setPeriodoPesquisa(event.target.value);
            setDateValidation(null);
          }}
        />
        {dateValidation?.fieldId === "periodoPesquisa" && <span className="filter-validation-message">{dateValidation.message}</span>}
      </div>

      <div className="filter-field">
        <label htmlFor="periodoConta" title="Data final do período de pesquisa">Até</label>
        <input
          id="periodoConta"
          type="date"
          value={periodoConta}
          min={periodoPesquisa || undefined}
          disabled={dataPesquisa === noneDateValue}
          className={dateValidation?.fieldId === "periodoConta" ? "filter-invalid-input" : ""}
          aria-invalid={dateValidation?.fieldId === "periodoConta"}
          onChange={(event) => {
            setPeriodoConta(event.target.value);
            setDateValidation(null);
          }}
        />
        {dateValidation?.fieldId === "periodoConta" && <span className="filter-validation-message">{dateValidation.message}</span>}
      </div>

      <div className="filter-field">
        <label htmlFor="codBeneficiario" title="Código do beneficiário">Cód. beneficiário</label>
        <input
          id="codBeneficiario"
          type="text"
          value={codBeneficiario}
          onChange={(event) => setCodBeneficiario(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="beneficiario">
          Beneficiário
        </label>
        <div className="beneficiary-autocomplete">
          <input
            id="beneficiario"
            type="text"
            autoComplete="off"
            value={beneficiario}
            onChange={(event) => {
              const value = event.target.value;
              setBeneficiario(value);
              if (beneficiaryAutocomplete) {
                setBeneficiarySelected(false);
                setCodBeneficiario("");
                beneficiaryAutocomplete.onSearch(value);
              }
            }}
          />
          {beneficiaryAutocomplete && !beneficiarySelected && beneficiario.trim().length >= 3 && (
            <div className="beneficiary-suggestions" role="listbox" aria-label="Sugestões de beneficiário">
              {beneficiaryAutocomplete.isSearching && <span>Buscando beneficiários…</span>}
              {!beneficiaryAutocomplete.isSearching && beneficiaryAutocomplete.suggestions.map((beneficiary) => (
                <button
                  key={beneficiary.id}
                  type="button"
                  role="option"
                  onClick={() => {
                    setBeneficiario(beneficiary.name);
                    setCodBeneficiario(beneficiary.id);
                    setBeneficiarySelected(true);
                    beneficiaryAutocomplete.onSelect();
                  }}
                >
                  {beneficiary.name} ({beneficiary.id})
                </button>
              ))}
              {!beneficiaryAutocomplete.isSearching && beneficiaryAutocomplete.suggestions.length === 0 && (
                <span>Nenhum beneficiário encontrado.</span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="filter-field">
        <label htmlFor="numeroGuiaOperadora" title="Número da guia da operadora">
          Nº guia (operadora)
        </label>

        <input
          id="numeroGuiaOperadora"
          type="text"
          value={numeroGuiaOperadora}
          onChange={(event) => setNumeroGuiaOperadora(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="tipoBeneficiario">Tipo beneficiário</label>
        <select
          id="tipoBeneficiario"
          value={tipoBeneficiario}
          onChange={(event) => setTipoBeneficiario(event.target.value)}
        >
          <option value="">Ambos</option>
          <option value="local">Local</option>
          <option value="interchange">Intercâmbio</option>
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="grupoAuditor">Grupo auditor</label>
        <select
          id="grupoAuditor"
          value={grupoAuditor}
          onChange={(event) => setGrupoAuditor(event.target.value)}
        >
          <option value="">Todas</option>
          {responsibleGroups.map((group) => (
            <option key={group.id} value={group.id}>{group.name}</option>
          ))}
        </select>
      </div>

          <div className="filter-actions">
            <button type="button" onClick={handleClear} disabled={isSearching}>
              Limpar filtro
            </button>

            <button type="button" onClick={handleFilter} disabled={isSearching}>
              {isSearching ? "Pesquisando…" : "Pesquisar"}
            </button>
          </div>
        </div>
      ) : (
        <div className="filters-summary" aria-live="polite">
          {activeFilters.length > 0 && (
            <>
              <div className="filters-summary-list" aria-label="Filtros selecionados">
                {visibleFilters.map(([label, value]) => (
                  <span className="filter-hint" key={label} title={`${label}: ${value}`}>
                    <strong>{label}:</strong> {value}
                  </span>
                ))}
              </div>

              {hiddenFiltersCount > 0 && (
                <button
                  className="filters-summary-more"
                  type="button"
                  onClick={() => setIsSummaryDialogOpen(true)}
                  aria-label={`Ver todos os ${activeFilters.length} filtros selecionados`}
                >
                  …
                </button>
              )}
            </>
          )}
        </div>
      )}

      <dialog
        className="filters-summary-dialog"
        ref={filtersDialogRef}
        aria-labelledby="filters-dialog-title"
      >
        <div className="filters-dialog-header">
          <h2 id="filters-dialog-title">Filtros selecionados</h2>
          <button type="button" onClick={() => setIsSummaryDialogOpen(false)} aria-label="Fechar">
            ×
          </button>
        </div>

        <ul>
          {activeFilters.map(([label, value]) => (
            <li key={label}>
              <strong>{label}:</strong> {value}
            </li>
          ))}
        </ul>
      </dialog>
    </section>
  );
}

function formatDate(value) {
  return value ? value.split("-").reverse().join("/") : "";
}

export default AuditTableFilters;

const DEFAULT_DATE_OPTIONS = [
  { value: "", label: "Nenhuma" },
  { value: "receivedDate", label: "Dt. recebimento protocolo" },
  { value: "startDate", label: "Dt. início" },
  { value: "endDate", label: "Dt. liberação" },
];

const DATE_OPTION_TITLES = {
  receivedDate: "Data de recebimento do protocolo",
  startDate: "Data de início da análise",
  endDate: "Data de liberação da análise",
};

const VALUE_FILTERS = [
  { id: "presentedValue", label: "Valor apresentado" },
  { id: "calculatedValue", label: "Valor calculado" },
  { id: "discountedValue", label: "Valor glosado" },
  { id: "releasedValue", label: "Valor liberado" },
];
