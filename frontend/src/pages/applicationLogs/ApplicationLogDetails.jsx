function Detail({ label, children, code = false }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <>
      <dt>{label}</dt>
      <dd>{code ? <code>{children}</code> : children}</dd>
    </>
  );
}

function ApplicationLogDetails({ log }) {
  const details = log.details;
  return (
    <div className="application-log-details">
      <dl>
        <Detail label="Sequência">{log.sequence}</Detail>
        <Detail label="Usuário">{log.username}</Detail>
        <Detail label="Perfil">{log.profileCode}</Detail>
        <Detail label="Estabelecimento">{log.establishment}</Detail>
        <Detail label="Ambiente">{log.environment}</Detail>
        <Detail label="Origem">{log.source}</Detail>
        <Detail label="Tipo de recurso">{log.resourceType}</Detail>
        <Detail label="Identificador do recurso" code>
          {log.resourceId}
        </Detail>
        <Detail label="Método HTTP">{log.httpMethod}</Detail>
        <Detail label="Endpoint" code>
          {log.endpoint}
        </Detail>
        <Detail label="Status HTTP">{log.httpStatus}</Detail>
        <Detail label="Duração">{log.durationMs === null ? null : `${log.durationMs} ms`}</Detail>
        <Detail label="Registros retornados">{log.resultCount}</Detail>
        <Detail label="Código do erro">{log.errorCode}</Detail>
        <Detail label="Etapa do erro">{log.errorStage}</Detail>
        <Detail label="ID da operação" code>
          {log.operationId}
        </Detail>
      </dl>
      {details && (
        <>
          <h3>Detalhes registrados</h3>
          <pre>{JSON.stringify(details, null, 2)}</pre>
        </>
      )}
    </div>
  );
}

export default ApplicationLogDetails;
