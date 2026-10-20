import { displayValue, getFilterItemDetailRows } from "./occurrenceDetailUtils";

const ITEM_GROUPS = [
  {
    type: "P",
    title: "Procedimentos",
    columns: [
      { key: "procedureCode", label: "Código procedimento" },
      { key: "procedureDescription", label: "Procedimento" },
      { key: "procedureGroup", label: "Grupo procedimento" },
      { key: "specialty", label: "Especialidade" },
      { key: "area", label: "Área" },
      { key: "structure", label: "Estrutura" },
    ],
  },
  {
    type: "M",
    title: "Materiais",
    columns: [
      { key: "structureCode", label: "Código estrutura" },
      { key: "structure", label: "Estrutura" },
      { key: "materialCode", label: "Código material" },
      { key: "materialDescription", label: "Material" },
    ],
  },
];

function FilterItemDetail({ item, onShowGrid }) {
  const itemType = item.type === "M" ? "material" : "procedimento";

  return (
    <section
      className="occurrence-rules-panel occurrence-filter-items-panel occurrence-filter-item-detail-view"
      aria-label={`Detalhes do ${itemType}`}
    >
      <header className="occurrence-item-detail-header">
        <button
          type="button"
          className="occurrence-detail-back"
          title="Voltar para a grade de itens"
          onClick={onShowGrid}
        >
          Grid
        </button>
      </header>
      <div className="occurrence-item-detail-content">
        <dl className="occurrence-filter-item-details">
          {getFilterItemDetailRows(item).map((row, rowIndex) => (
            <div
              className="occurrence-filter-item-details-row"
              key={`detail-row-${rowIndex}`}
              style={{ "--field-count": row.length }}
            >
              {row.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{displayValue(value)}</dd>
                </div>
              ))}
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function OccurrenceFilterItemsPanel({
  filter,
  items,
  loading,
  error,
  selectedItem,
  selectedDetailsItem,
  onSelectItem,
  onRetry,
  onShowDetails,
  onShowGrid,
}) {
  if (selectedDetailsItem) {
    return <FilterItemDetail item={selectedDetailsItem} onShowGrid={onShowGrid} />;
  }

  return (
    <section
      className="occurrence-rules-panel occurrence-filter-items-panel"
      aria-labelledby="occurrence-items-title"
    >
      <header className="occurrence-rules-header">
        <div className="occurrence-filter-item-heading">
          <h3 id="occurrence-items-title">
            {filter.type === "Procedimento"
              ? "Procedimentos"
              : filter.type === "Material"
                ? "Materiais"
                : "Itens do filtro"}
          </h3>
          {!loading && !error && <span className="occurrence-rules-count">{items.length}</span>}
        </div>
        <button
          type="button"
          className="occurrence-filter-item-detail-button"
          disabled={!selectedItem}
          onClick={onShowDetails}
        >
          Ver detalhes
        </button>
      </header>

      {loading ? (
        <p className="occurrences-catalog-empty" role="status">
          Carregando itens...
        </p>
      ) : error ? (
        <div className="occurrences-catalog-message is-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={onRetry}>
            Tentar novamente
          </button>
        </div>
      ) : items.length === 0 ? (
        <p className="occurrences-catalog-empty">Nenhum procedimento ou material cadastrado.</p>
      ) : (
        <div className="occurrence-filter-item-groups">
          {ITEM_GROUPS.map((group) => {
            const groupItems = items.filter((item) => item.type === group.type);
            if (groupItems.length === 0) return null;

            return (
              <div className="occurrence-rules-table-wrap" key={group.type}>
                {items.some((item) => item.type !== items[0].type) && (
                  <h4 className="occurrence-filter-item-group-title">
                    {group.title} ({groupItems.length})
                  </h4>
                )}
                <table className="occurrence-rules-table occurrence-filter-items-table">
                  <thead>
                    <tr>
                      {group.columns.map((column) => (
                        <th scope="col" key={column.key}>
                          {column.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {groupItems.map((item) => {
                      const isSelected =
                        selectedItem?.sequence === item.sequence &&
                        selectedItem?.type === item.type;

                      return (
                        <tr
                          key={`${item.type}-${item.sequence}`}
                          tabIndex={0}
                          aria-selected={isSelected}
                          className={isSelected ? "is-selected" : ""}
                          title="Selecione para consultar os detalhes"
                          onClick={() => onSelectItem(item)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              onSelectItem(item);
                            }
                          }}
                        >
                          {group.columns.map((column) => (
                            <td key={column.key}>{displayValue(item[column.key])}</td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default OccurrenceFilterItemsPanel;
