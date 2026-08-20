import { useEffect, useRef, useState } from "react";
import "./AuditTableFilters.css";

function AuditTableFilters({ onFilter }) {
  const filtersDialogRef = useRef(null);
  const [isFiltersOpen, setIsFiltersOpen] = useState(true);
  const [isSummaryDialogOpen, setIsSummaryDialogOpen] = useState(false);
  const [closeFilterAutomatically, setCloseFilterAutomatically] = useState(true);
  const [numeroAuditoria, setNumeroAuditoria] = useState("");
  const [loginAuditor, setLoginAuditor] = useState("");
  const [tipo, setTipo] = useState("");
  const [situacao, setSituacao] = useState("Todas");
  const [numeroLote, setNumeroLote] = useState("");
  const [valorOriginal, setValorOriginal] = useState("");
  const [protocoloLote, setProtocoloLote] = useState("");
  const [prestador, setPrestador] = useState("");
  const [dataPesquisa, setDataPesquisa] = useState("startDate");
  const [periodoPesquisa, setPeriodoPesquisa] = useState("");
  const [codBeneficiario, setCodBeneficiario] = useState("");
  const [beneficiario, setBeneficiario] = useState("");
  const [cpf, setCpf] = useState("");
  const [periodoConta, setPeriodoConta] = useState("");
  const [auditoriasExcluidas, setAuditoriasExcluidas] = useState(false);
  const [tipoBeneficiario, setTipoBeneficiario] = useState("Ambos");
  const [categoria, setCategoria] = useState("");
  const [periodoEntradaConta, setPeriodoEntradaConta] = useState("");
  const [numeroGuiaOperadora, setNumeroGuiaOperadora] = useState("");
  const [criterio, setCriterio] = useState("");
  const [alertaLiberacao, setAlertaLiberacao] = useState(false);

  const activeFilters = [
    ["Nº auditoria", numeroAuditoria],
    ["Login auditor", loginAuditor],
    ["Tipo", tipo],
    ["Situação", situacao !== "Todas" ? situacao : ""],
    ["Número do lote", numeroLote],
    ["Valor original", valorOriginal],
    ["Protocolo do lote", protocoloLote],
    ["Prestador", prestador],
    ["Período de pesquisa de", formatDate(periodoPesquisa)],
    ["Até", formatDate(periodoConta)],
    ["Cód. beneficiário", codBeneficiario],
    ["Beneficiário", beneficiario],
    ["CPF", cpf],
    ["Auditorias excluídas", auditoriasExcluidas ? "Sim" : ""],
    ["Tipo beneficiário", tipoBeneficiario !== "Ambos" ? tipoBeneficiario : ""],
    ["Categoria", categoria],
    ["Período entrada da conta", formatDate(periodoEntradaConta)],
    ["Nº guia (operadora)", numeroGuiaOperadora],
    ["Critério", criterio],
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

  const handleClear = () => {
    setNumeroAuditoria("");
    setLoginAuditor("");
    setTipo("");
    setSituacao("Todas");
    setNumeroLote("");
    setValorOriginal("");
    setProtocoloLote("");
    setPrestador("");
    setDataPesquisa("startDate");
    setPeriodoPesquisa("");
    setCodBeneficiario("");
    setBeneficiario("");
    setCpf("");
    setPeriodoConta("");
    setAuditoriasExcluidas(false);
    setTipoBeneficiario("Ambos");
    setCategoria("");
    setPeriodoEntradaConta("");
    setNumeroGuiaOperadora("");
    setCriterio("");
    setAlertaLiberacao(false);

    onFilter({
      numeroAuditoria: "",
      loginAuditor: "",
      tipo: "",
      situacao: "Todas",
      numeroLote: "",
      valorOriginal: "",
      protocoloLote: "",
      prestador: "",
      dataPesquisa: "startDate",
      periodoPesquisa: "",
      codBeneficiario: "",
      beneficiario: "",
      cpf: "",
      periodoConta: "",
      auditoriasExcluidas: false,
      tipoBeneficiario: "Ambos",
      categoria: "",
      periodoEntradaConta: "",
      numeroGuiaOperadora: "",
      criterio: "",
      alertaLiberacao: false,
    });
  };

  const handleFilter = () => {
    onFilter({
      numeroAuditoria,
      loginAuditor,
      tipo,
      situacao,
      numeroLote,
      valorOriginal,
      protocoloLote,
      prestador,
      dataPesquisa,
      periodoPesquisa,
      codBeneficiario,
      beneficiario,
      cpf,
      periodoConta,
      auditoriasExcluidas,
      tipoBeneficiario,
      categoria,
      periodoEntradaConta,
      numeroGuiaOperadora,
      criterio,
      alertaLiberacao,
    });

    if (closeFilterAutomatically) {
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
        <label htmlFor="loginAuditor">Login auditor</label>
        <input
          id="loginAuditor"
          type="text"
          value={loginAuditor}
          onChange={(event) => setLoginAuditor(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="tipo">Tipo</label>
        <input
          id="tipo"
          type="text"
          value={tipo}
          onChange={(event) => setTipo(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="situacao">Situação</label>
        <select
          id="situacao"
          value={situacao}
          onChange={(event) => setSituacao(event.target.value)}
        >
          <option value="Todas">Todas</option>
          <option value="Pendente">Pendente</option>
          <option value="Em andamento">Em andamento</option>
          <option value="Encerrada">Encerrada</option>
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
        <label htmlFor="valorOriginal">Valor original</label>
        <input
          id="valorOriginal"
          type="text"
          value={valorOriginal}
          onChange={(event) => setValorOriginal(event.target.value)}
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
        <label htmlFor="prestador">Prestador</label>
        <input
          id="prestador"
          type="text"
          value={prestador}
          onChange={(event) => setPrestador(event.target.value)}
        />
      </div>

      <fieldset className="filter-field filter-date-field">
        <legend>Data para pesquisa</legend>
        <div className="filter-date-options">
          <label>
            <input
              type="radio"
              name="dataPesquisa"
              value="receivedDate"
              checked={dataPesquisa === "receivedDate"}
              onChange={(event) => setDataPesquisa(event.target.value)}
            />
            Dt. recebimento
          </label>
          <label>
            <input
              type="radio"
              name="dataPesquisa"
              value="startDate"
              checked={dataPesquisa === "startDate"}
              onChange={(event) => setDataPesquisa(event.target.value)}
            />
            Dt. início
          </label>
          <label>
            <input
              type="radio"
              name="dataPesquisa"
              value="endDate"
              checked={dataPesquisa === "endDate"}
              onChange={(event) => setDataPesquisa(event.target.value)}
            />
            Dt. fim
          </label>
        </div>
      </fieldset>

      <div className="filter-field">
        <label htmlFor="periodoPesquisa">Período de pesquisa de</label>
        <input
          id="periodoPesquisa"
          type="date"
          value={periodoPesquisa}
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
        <label htmlFor="cpf">CPF</label>
        <input
          id="cpf"
          type="text"
          value={cpf}
          onChange={(event) => setCpf(event.target.value)}
        />
      </div>

      <div className="filter-field filter-checkbox">
        <label htmlFor="auditoriasExcluidas">
          Auditorias excluídas
        </label>

        <input
          id="auditoriasExcluidas"
          type="checkbox"
          checked={auditoriasExcluidas}
          onChange={(event) => setAuditoriasExcluidas(event.target.checked)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="tipoBeneficiario">Tipo beneficiário</label>
        <select
          id="tipoBeneficiario"
          value={tipoBeneficiario}
          onChange={(event) => setTipoBeneficiario(event.target.value)}
        >
          <option value="Ambos">Ambos</option>
          <option value="Titular">Titular</option>
          <option value="Dependente">Dependente</option>
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="categoria">Categoria</label>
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

      <div className="filter-field">
        <label htmlFor="periodoEntradaConta">
          Período entrada da conta
        </label>

        <input
          id="periodoEntradaConta"
          type="date"
          value={periodoEntradaConta}
          onChange={(event) => setPeriodoEntradaConta(event.target.value)}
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
        <label htmlFor="criterio">Critério</label>
        <input
          id="criterio"
          type="text"
          value={criterio}
          onChange={(event) => setCriterio(event.target.value)}
        />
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

          <div className="filter-actions">
            <button type="button" onClick={handleClear}>
              Limpar filtro
            </button>

            <button type="button" onClick={handleFilter}>
              Pesquisar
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
