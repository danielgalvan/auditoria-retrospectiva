import { useEffect, useState } from "react";

import { clearApplicationLogs, getApplicationLogs } from "../../services/applicationLogsService";
import ApplicationLogList from "./ApplicationLogList";
import "./ApplicationLogs.css";

const CATEGORIES = [
  ["", "Todos"],
  ["error", "Erros"],
  ["change", "Alterações"],
  ["query", "Consultas"],
  ["procedure", "Procedures"],
  ["access", "Acessos"],
];

const CATEGORY_LABELS = {
  error: "Erro",
  change: "Alteração",
  query: "Consulta",
  procedure: "Procedure",
  access: "Acesso",
};

function formatTimestamp(timestamp) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(timestamp));
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function RenderedQuery({ query, parameters }) {
  const values = Object.values(parameters || {})
    .filter((value) => value !== null && value !== undefined)
    .map(String)
    .filter(Boolean);

  if (values.length === 0) {
    return <pre>{query}</pre>;
  }

  const matcher = new RegExp(`(${values.map(escapeRegExp).join("|")})`, "g");

  return (
    <pre>
      {query
        .split(matcher)
        .map((part, index) => (values.includes(part) ? <strong key={index}>{part}</strong> : part))}
    </pre>
  );
}

function LogDetails({ details }) {
  const {
    auditNumber,
    connection,
    user,
    parameters,
    queryTemplate,
    queryWithParameters,
    frontendSource,
    frontendAlertSource,
    backendSource,
    resultCount,
    durationMs,
    queryStrategy,
    procedureName,
    procedureParameters,
    procedureOutputParameters,
    objectContext,
  } = details;

  return (
    <div className="application-log-details">
      <dl>
        {auditNumber && (
          <>
            <dt>Auditoria</dt>
            <dd>{auditNumber}</dd>
          </>
        )}
        {connection && (
          <>
            <dt>Conexão</dt>
            <dd>{connection}</dd>
          </>
        )}
        {user && (
          <>
            <dt>Usuário</dt>
            <dd>{user}</dd>
          </>
        )}
        {frontendSource && (
          <>
            <dt>Origem da requisição</dt>
            <dd>
              <code>{frontendSource}</code>
            </dd>
          </>
        )}
        {frontendAlertSource && (
          <>
            <dt>Origem do alerta</dt>
            <dd>
              <code>{frontendAlertSource}</code>
            </dd>
          </>
        )}
        {queryStrategy && (
          <>
            <dt>Estratégia</dt>
            <dd>{queryStrategy}</dd>
          </>
        )}
        {procedureName && (
          <>
            <dt>Objeto chamado</dt>
            <dd>
              <code>{procedureName}</code>
            </dd>
          </>
        )}
        {typeof resultCount === "number" && (
          <>
            <dt>Registros retornados</dt>
            <dd>{resultCount}</dd>
          </>
        )}
        {typeof durationMs === "number" && (
          <>
            <dt>Duração</dt>
            <dd>{durationMs} ms</dd>
          </>
        )}
        {backendSource && (
          <>
            <dt>Origem no backend</dt>
            <dd>
              <code>{backendSource}</code>
            </dd>
          </>
        )}
      </dl>
      {parameters && (
        <>
          <h3>Parâmetros</h3>
          <pre>{JSON.stringify(parameters, null, 2)}</pre>
        </>
      )}
      {procedureParameters && (
        <>
          <h3>Parâmetros de entrada</h3>
          <pre>{JSON.stringify(procedureParameters, null, 2)}</pre>
        </>
      )}
      {procedureOutputParameters && (
        <>
          <h3>Parâmetros de saída</h3>
          <pre>{JSON.stringify(procedureOutputParameters, null, 2)}</pre>
        </>
      )}
      {objectContext && (
        <>
          <h3>Contexto dos objetos</h3>
          <pre>{JSON.stringify(objectContext, null, 2)}</pre>
        </>
      )}
      {queryTemplate && (
        <>
          <h3>Consulta SQL</h3>
          <pre>{queryTemplate}</pre>
        </>
      )}
      {queryWithParameters && (
        <>
          <h3>Consulta SQL gerada</h3>
          <RenderedQuery query={queryWithParameters} parameters={parameters} />
        </>
      )}
    </div>
  );
}

function ApplicationLogs() {
  const [category, setCategory] = useState("error");
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState("");
  const [expandedLogs, setExpandedLogs] = useState([]);
  const [isClearing, setIsClearing] = useState(false);

  useEffect(() => {
    getApplicationLogs(category)
      .then((data) => {
        setLogs(data);
        setError("");
      })
      .catch(() => setError("Não foi possível carregar os logs."));
  }, [category]);

  async function handleClearLogs() {
    setIsClearing(true);

    try {
      await clearApplicationLogs(category);
      setLogs([]);
      setExpandedLogs([]);
      setError("");
    } catch {
      setError("Não foi possível limpar os logs.");
    } finally {
      setIsClearing(false);
    }
  }

  return (
    <main className="application-logs">
      <header className="application-logs-header">
        <div>
          <h1>Logs da aplicação</h1>
          <p>Eventos técnicos sem exposição de dados sensíveis.</p>
        </div>
      </header>

      <section className="application-logs-card">
        <div className="application-logs-toolbar">
          <div>
            <h2>Eventos registrados</h2>
            <p>Consulte erros e acompanhe os demais eventos da aplicação.</p>
          </div>
          <div className="application-logs-actions">
            <label className="application-logs-filter">
              <span>Categoria</span>
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                {CATEGORIES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="application-logs-clear"
              onClick={handleClearLogs}
              disabled={isClearing || logs.length === 0}
            >
              {isClearing ? "Limpando..." : "Limpar logs"}
            </button>
          </div>
        </div>

        {error && (
          <div className="application-logs-feedback error" role="alert">
            <span aria-hidden="true">!</span>
            <div>
              <strong>Não foi possível carregar os logs</strong>
              <p>Verifique se o backend está em execução e tente novamente.</p>
            </div>
          </div>
        )}
        {!error && logs.length === 0 && (
          <div className="application-logs-feedback empty">
            <strong>Nenhum log encontrado</strong>
            <p>Não há eventos registrados para esta categoria.</p>
          </div>
        )}

        <ApplicationLogList
          logs={logs}
          expandedLogs={expandedLogs}
          formatTimestamp={formatTimestamp}
          categoryLabels={CATEGORY_LABELS}
          renderDetails={(details) => <LogDetails details={details} />}
          onToggle={(key) =>
            setExpandedLogs((current) =>
              current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
            )
          }
        />
      </section>
    </main>
  );
}

export default ApplicationLogs;
