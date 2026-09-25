import HighlightedQuery from "./HighlightedQuery";

function ApplicationLogDetails({ details }) {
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
          <HighlightedQuery query={queryWithParameters} parameters={parameters} />
        </>
      )}
    </div>
  );
}

export default ApplicationLogDetails;
