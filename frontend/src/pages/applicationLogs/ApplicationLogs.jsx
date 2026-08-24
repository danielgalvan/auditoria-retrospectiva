import { useEffect, useState } from "react";

import { getApplicationLogs } from "../../services/applicationLogsService";
import "./ApplicationLogs.css";

const CATEGORIES = [
  ["", "Todos"],
  ["error", "Erros"],
  ["change", "Alterações"],
  ["query", "Consultas"],
  ["access", "Acessos"],
];

const CATEGORY_LABELS = {
  error: "Erro",
  change: "Alteração",
  query: "Consulta",
  access: "Acesso",
};

function formatTimestamp(timestamp) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(timestamp));
}

function LogDetails({ details }) {
  const {
    auditNumber,
    connection,
    parameters,
    queryTemplate,
    queryWithParameters,
    frontendSource,
    frontendAlertSource,
    backendSource,
  } = details;

  return (
    <div className="application-log-details">
      <dl>
        {auditNumber && <><dt>Auditoria</dt><dd>{auditNumber}</dd></>}
        {connection && <><dt>Conexão</dt><dd>{connection}</dd></>}
        {frontendSource && <><dt>Origem da requisição</dt><dd><code>{frontendSource}</code></dd></>}
        {frontendAlertSource && <><dt>Origem do alerta</dt><dd><code>{frontendAlertSource}</code></dd></>}
        {backendSource && <><dt>Origem no backend</dt><dd><code>{backendSource}</code></dd></>}
      </dl>
      {parameters && <><h3>Parâmetros</h3><pre>{JSON.stringify(parameters, null, 2)}</pre></>}
      {queryTemplate && <><h3>Consulta com parâmetros</h3><pre>{queryTemplate}</pre></>}
      {queryWithParameters && <><h3>Consulta executada</h3><pre>{queryWithParameters}</pre></>}
    </div>
  );
}

function ApplicationLogs() {
  const [category, setCategory] = useState("error");
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    getApplicationLogs(category)
      .then((data) => {
        setLogs(data);
        setError("");
      })
      .catch(() => setError("Não foi possível carregar os logs."));
  }, [category]);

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
          <label className="application-logs-filter">
            <span>Categoria</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              {CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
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

        <div className="application-log-list">
          {logs.map((log, index) => (
            <article className={`application-log application-log-${log.category}`} key={`${log.timestamp}-${index}`}>
              <header>
                <span className="application-log-category">{CATEGORY_LABELS[log.category]}</span>
                <time>{formatTimestamp(log.timestamp)}</time>
              </header>
              <strong>{log.message}</strong>
              <p>Evento: {log.event}</p>
              {Object.keys(log.details).length > 0 && <LogDetails details={log.details} />}
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

export default ApplicationLogs;
