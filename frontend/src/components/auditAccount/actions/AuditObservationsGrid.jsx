function formatDate(value) {
  return value ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value)) : "—";
}

function AuditObservationsGrid({ title, observations, isLoading, dateField, selected, onSelect, onAdd, onEdit, onDelete }) {
  return <section className="audit-observations-panel"><div className="audit-observations-panel-header"><h3>{title}</h3><div><button type="button" onClick={onAdd}>Adicionar</button><button type="button" disabled={!selected} onClick={onEdit}>Editar</button><button type="button" className="audit-observations-delete" disabled={!selected} onClick={onDelete}>Excluir</button></div></div>{isLoading ? <p>Carregando observações...</p> : observations.length === 0 ? <p>Nenhuma observação encontrada.</p> : <div className="audit-observations-table-wrapper"><table><thead><tr><th>Usuário</th><th>Data</th><th>Observação</th></tr></thead><tbody>{observations.map((observation) => <tr key={observation.sequence} className={selected?.sequence === observation.sequence ? "is-selected" : ""} onClick={() => onSelect(observation)} tabIndex={0}><td>{observation.username || "—"}</td><td>{formatDate(observation[dateField])}</td><td title={observation.observation}>{observation.observationGrid || "—"}</td></tr>)}</tbody></table></div>}</section>;
}

export default AuditObservationsGrid;
