import { useState } from "react";
import "./AuditTableFilters.css";

function AuditTableFilters({ onFilter }) {
  const [numeroAuditoria, setNumeroAuditoria] = useState("");
  const [loginAuditor, setLoginAuditor] = useState("");
  const [tipo, setTipo] = useState("");
  const [situacao, setSituacao] = useState("Todas");
  const [numeroLote, setNumeroLote] = useState("");
  const [valorOriginal, setValorOriginal] = useState("");
  const [protocoloLote, setProtocoloLote] = useState("");
  const [prestador, setPrestador] = useState("");
  const [periodoPesquisa, setPeriodoPesquisa] = useState("");
  const [codBeneficiario, setCodBeneficiario] = useState("");
  const [periodoConta, setPeriodoConta] = useState("");
  const [auditoriasExcluidas, setAuditoriasExcluidas] = useState(false);
  const [tipoBeneficiario, setTipoBeneficiario] = useState("Ambos");
  const [categoria, setCategoria] = useState("");
  const [periodoEntradaConta, setPeriodoEntradaConta] = useState("");
  const [numeroGuiaOperadora, setNumeroGuiaOperadora] = useState("");
  const [criterio, setCriterio] = useState("");
  const [alertaLiberacao, setAlertaLiberacao] = useState(false);

  const handleClear = () => {
    setNumeroAuditoria("");
    setLoginAuditor("");
    setTipo("");
    setSituacao("Todas");
    setNumeroLote("");
    setValorOriginal("");
    setProtocoloLote("");
    setPrestador("");
    setPeriodoPesquisa("");
    setCodBeneficiario("");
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
      periodoPesquisa: "",
      codBeneficiario: "",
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
      periodoPesquisa,
      codBeneficiario,
      periodoConta,
      auditoriasExcluidas,
      tipoBeneficiario,
      categoria,
      periodoEntradaConta,
      numeroGuiaOperadora,
      criterio,
      alertaLiberacao,
    });
  };

  return (
    <div className="card-container audit-table-filters">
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

      <div className="filter-field">
        <label htmlFor="periodoPesquisa">Período de pesquisa</label>
        <input
          id="periodoPesquisa"
          type="date"
          value={periodoPesquisa}
          onChange={(event) => setPeriodoPesquisa(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="codBeneficiario">Cód. beneficiário</label>
        <input
          id="codBeneficiario"
          type="text"
          value={codBeneficiario}
          onChange={(event) => setCodBeneficiario(event.target.value)}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="periodoConta">Período da conta</label>
        <input
          id="periodoConta"
          type="date"
          value={periodoConta}
          onChange={(event) => setPeriodoConta(event.target.value)}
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
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="categoria">Categoria</label>
        <input
          id="categoria"
          type="text"
          value={categoria}
          onChange={(event) => setCategoria(event.target.value)}
        />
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
  );
}

export default AuditTableFilters;