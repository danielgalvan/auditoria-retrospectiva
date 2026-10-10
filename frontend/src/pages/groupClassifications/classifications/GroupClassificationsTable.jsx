function renderClassificationStatus(classification) {
  if (classification.enabled) {
    return <span className="group-classification-status is-enabled">Habilitada</span>;
  }
  if (classification.configurationSequence !== null) {
    return <span className="group-classification-status is-disabled">Inativa</span>;
  }
  return <span className="group-classification-status">Não configurada</span>;
}

function GroupClassificationsTable({
  catalog,
  visibleCatalog,
  loading,
  selectedClassificationSequence,
  onSelect,
}) {
  if (loading) {
    return (
      <p className="group-classifications-empty" role="status">
        Carregando classificações...
      </p>
    );
  }

  if (visibleCatalog.length === 0) {
    return (
      <p className="group-classifications-empty">
        {catalog.length === 0
          ? "Nenhuma classificação ativa foi encontrada no catálogo do Tasy."
          : "Nenhuma classificação corresponde aos filtros informados."}
      </p>
    );
  }

  return (
    <div className="group-classifications-table-container">
      <table className="group-classifications-table">
        <thead>
          <tr>
            <th scope="col">Classificação</th>
            <th scope="col">Código</th>
            <th scope="col">Situação na aplicação</th>
          </tr>
        </thead>
        <tbody>
          {visibleCatalog.map((classification) => {
            const sequence = classification.classificationSequence;
            const isSelected = selectedClassificationSequence === sequence;

            return (
              <tr
                key={sequence}
                className={`group-classification-row${isSelected ? " is-selected" : ""}`}
                onClick={() => onSelect(sequence)}
                onKeyDown={(event) => {
                  if (
                    event.target === event.currentTarget &&
                    (event.key === "Enter" || event.key === " ")
                  ) {
                    event.preventDefault();
                    onSelect(sequence);
                  }
                }}
                tabIndex={0}
                aria-selected={isSelected}
                title="Selecione para exibir as ações"
              >
                <td>{classification.description}</td>
                <td>{sequence}</td>
                <td>{renderClassificationStatus(classification)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default GroupClassificationsTable;
