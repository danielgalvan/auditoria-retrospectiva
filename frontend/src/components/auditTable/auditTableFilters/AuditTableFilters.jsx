import { useEffect, useRef, useState } from "react";
import { AUDIT_STATUSES } from "../../../constants/auditStatuses";
import "./AuditTableFilters.css";

function AuditTableFilters({ onFilter, responsibleGroups, isSearching }) {
  const filtersDialogRef = useRef(null);
  const [isFiltersOpen, setIsFiltersOpen] = useState(true);
  const [isSummaryDialogOpen, setIsSummaryDialogOpen] = useState(false);
  const [closeFilterAutomatically, setCloseFilterAutomatically] = useState(true);
  const [numeroAuditoria, setNumeroAuditoria] = useState("");
  const [auditorResponsibility, setAuditorResponsibility] = useState("all");
  const [tipo, setTipo] = useState("");
  const [grupoResponsavel, setGrupoResponsavel] = useState("");
  const [situacao, setSituacao] = useState("Todas");
  const [numeroLote, setNumeroLote] = useState("");
  const [valorOriginalDe, setValorOriginalDe] = useState("");
  const [valorOriginalAte, setValorOriginalAte] = useState("");
  const [protocoloLote, setProtocoloLote] = useState("");
  const [prestador, setPrestador] = useState("");
  const [dataPesquisa, setDataPesquisa] = useState("");
  const [periodoPesquisa, setPeriodoPesquisa] = useState("");
  const [codBeneficiario, setCodBeneficiario] = useState("");
  const [beneficiario, setBeneficiario] = useState("");
  const [periodoConta, setPeriodoConta] = useState("");
  const [categoria, setCategoria] = useState("");
  const [auditoriasExcluidas, setAuditoriasExcluidas] = useState(false);
  const [tipoBeneficiario, setTipoBeneficiario] = useState("");
  const [criterio, setCriterio] = useState("");
  const [numeroGuiaOperadora, setNumeroGuiaOperadora] = useState("");
  const [alertaLiberacao, setAlertaLiberacao] = useState(false);

  const activeFilters = [
    ["Nº auditoria", numeroAuditoria],
    [
      "Responsabilidade",
      auditorResponsibility === "all"
        ? ""
        : {
            mine: "Sob minha responsabilidade",
            assigned: "Com responsável definido",
            unassigned: "Sem responsável definido",
          }[auditorResponsibility],
    ],
    ["Tipo", tipo],
    ["Grupo responsável", responsibleGroups.find((group) => String(group.id) === grupoResponsavel)?.name || ""],
    ["Situação", situacao !== "Todas" ? situacao : ""],
    ["Número do lote", numeroLote],
    ["Valor original — De", valorOriginalDe],
    ["Valor original — Até", valorOriginalAte],
    ["Protocolo do lote", protocoloLote],
    ["Prestador", prestador],
    ["Período de pesquisa de", formatDate(periodoPesquisa)],
    ["Até", formatDate(periodoConta)],
    ["Cód. beneficiário", codBeneficiario],
    ["Beneficiário", beneficiario],
    ["Tipo beneficiário", tipoBeneficiario],
    ["Nº guia (operadora)", numeroGuiaOperadora],
    ["Alerta de liberação", alertaLiberacao ? "Sim" : ""],
  ].filter(([, value]) => value);

  const visibleFilters = activeFilters.slice(0, 3);
  const hiddenFiltersCount = activeFilters.length - visibleFilters.length;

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
    setAuditorResponsibility("all");
    setTipo("");
    setGrupoResponsavel("");
    setSituacao("Todas");
    setNumeroLote("");
    setValorOriginalDe("");
    setValorOriginalAte("");
    setProtocoloLote("");
    setPrestador("");
    setDataPesquisa("");
    setPeriodoPesquisa("");
    setCodBeneficiario("");
    setBeneficiario("");
    setPeriodoConta("");
    setCategoria("");
    setAuditoriasExcluidas(false);
    setTipoBeneficiario("");
    setCriterio("");
    setNumeroGuiaOperadora("");
    setAlertaLiberacao(false);

    await onFilter({
      numeroAuditoria: "",
      auditorResponsibility: "all",
      tipo: "",
      grupoResponsavel: "",
      situacao: "Todas",
      numeroLote: "",
      valorOriginalDe: "",
      valorOriginalAte: "",
      protocoloLote: "",
      prestador: "",
      dataPesquisa: "",
      periodoPesquisa: "",
      codBeneficiario: "",
      beneficiario: "",
      periodoConta: "",
      categoria: "",
      auditoriasExcluidas: false,
      tipoBeneficiario: "",
      criterio: "",
      numeroGuiaOperadora: "",
      alertaLiberacao: false,
    });
  };

  const handleFilter = async () => {
    const wasSuccessful = await onFilter({
      numeroAuditoria,
      auditorResponsibility,
      tipo,
      grupoResponsavel,
      situacao,
      numeroLote,
      valorOriginalDe,
      valorOriginalAte,
      protocoloLote,
      prestador,
      dataPesquisa,
      periodoPesquisa,
      codBeneficiario,
      beneficiario,
      periodoConta,
      categoria,
      auditoriasExcluidas,
      tipoBeneficiario,
      criterio,
      numeroGuiaOperadora,
      alertaLiberacao,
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
        <div className="audit-table-filters">
          <div className="filter-field">
        <label htmlFor="numeroAuditoria">Nº auditoria</label>
        <input
          id="numeroAuditoria"
          type="text"
          placeholder="Ex: 12345"
          value={numeroAuditoria}
          onChange={(event) => setNumeroAuditoria(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="auditorResponsibility">Responsabilidade</label>
        <select
          id="auditorResponsibility"
          value={auditorResponsibility}
          onChange={(event) => setAuditorResponsibility(event.target.value)}
        >
          <option value="all">Todas as auditorias</option>
          <option value="mine">Sob minha responsabilidade</option>
          <option value="assigned">Com responsável definido</option>
          <option value="unassigned">Sem responsável definido</option>
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="tipo">Tipo</label>
        <select
          id="tipo"
          value={tipo}
          onChange={(event) => setTipo(event.target.value)}
        >
          <option value="">Todas</option>
          <option value="Guia de consulta">Guia de consulta</option>
          <option value="Guia de Honorário Individual">Guia de Honorário Individual</option>
          <option value="Guia de Resumo de Internação">Guia de Resumo de Internação</option>
          <option value="Guia de SP/SADT">Guia de SP/SADT</option>
          <option value="Guia de Tratamento Odontológico">Guia de Tratamento Odontológico</option>
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="grupoResponsavel">Grupo responsável</label>
        <select
          id="grupoResponsavel"
          value={grupoResponsavel}
          onChange={(event) => setGrupoResponsavel(event.target.value)}
        >
          <option value="">Todos</option>
          {responsibleGroups.map((group) => (
            <option key={group.id} value={group.id}>{group.name}</option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="situacao">Situação</label>
        <select
          id="situacao"
          value={situacao}
          onChange={(event) => setSituacao(event.target.value)}
        >
          <option value="Todas">Todas</option>
          {AUDIT_STATUSES.map((status) => (
            <option key={status.value} value={status.value}>{status.value}</option>
          ))}
        </select>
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
        <label htmlFor="valorOriginalDe">Valor original — De</label>
        <input
          id="valorOriginalDe"
          type="text"
          inputMode="decimal"
          placeholder="Ex: 1.000,00"
          value={valorOriginalDe}
          onChange={(event) => setValorOriginalDe(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="valorOriginalAte">Até</label>
        <input
          id="valorOriginalAte"
          type="text"
          inputMode="decimal"
          placeholder="Ex: 5.000,00"
          value={valorOriginalAte}
          onChange={(event) => setValorOriginalAte(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="prestador">Prestador</label>
        <input
          id="prestador"
          type="text"
          value={prestador}
          onChange={(event) => setPrestador(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="dataPesquisa">Data para pesquisa</label>
        <select
          id="dataPesquisa"
          value={dataPesquisa}
          onChange={(event) => {
            const selectedDate = event.target.value;
            setDataPesquisa(selectedDate);

            if (!selectedDate) {
              setPeriodoPesquisa("");
              setPeriodoConta("");
            }
          }}
        >
          <option value="">Nenhuma</option>
          <option value="receivedDate">Dt. recebimento</option>
          <option value="startDate">Dt. início</option>
          <option value="endDate">Dt. fim</option>
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="periodoPesquisa">Período de pesquisa de</label>
        <input
          id="periodoPesquisa"
          type="date"
          value={periodoPesquisa}
          disabled={!dataPesquisa}
          onChange={(event) => setPeriodoPesquisa(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="periodoConta">Até</label>
        <input
          id="periodoConta"
          type="date"
          value={periodoConta}
          min={periodoPesquisa || undefined}
          disabled={!dataPesquisa}
          onChange={(event) => setPeriodoConta(event.target.value)}
        />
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
        <label htmlFor="beneficiario">Beneficiário</label>
        <input
          id="beneficiario"
          type="text"
          value={beneficiario}
          onChange={(event) => setBeneficiario(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="numeroGuiaOperadora">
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
          <option value="">Todas as origens</option>
          <option value="Contas de prestadores">Contas de prestadores</option>
          <option value="Custo Pós-estabelecido">Custo Pós-estabelecido</option>
          <option value="Contas de intercâmbio">Contas de intercâmbio</option>
          <option value="Recurso de glosas de prestadores">Recurso de glosas de prestadores</option>
        </select>
      </div>

      <div className="filter-field filter-checkbox">
        <label htmlFor="alertaLiberacao">
          Contas com alerta de auditoria de liberação
        </label>

        <input
          id="alertaLiberacao"
          type="checkbox"
          checked={alertaLiberacao}
          onChange={(event) => setAlertaLiberacao(event.target.checked)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="categoria">Categoria*</label>
        <select
          id="categoria"
          value={categoria}
          onChange={(event) => setCategoria(event.target.value)}
        >
          <option value="">Todas</option>
          <option value="Eletiva">Eletiva</option>
          <option value="Urgência">Urgência</option>
          <option value="Internação">Internação</option>
        </select>
      </div>

      <div className="filter-field filter-checkbox">
        <label htmlFor="auditoriasExcluidas">Auditorias excluídas*</label>
        <input
          id="auditoriasExcluidas"
          type="checkbox"
          checked={auditoriasExcluidas}
          onChange={(event) => setAuditoriasExcluidas(event.target.checked)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="criterio">Critério*</label>
        <input
          id="criterio"
          type="text"
          value={criterio}
          onChange={(event) => setCriterio(event.target.value)}
        />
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
