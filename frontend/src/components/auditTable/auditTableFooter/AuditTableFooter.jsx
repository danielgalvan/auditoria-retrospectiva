import "./AuditTableFooter.css";

function AuditTableFooter({
  total,
  currentPage,
  itemsPerPage,
  onPageChange,
  onItemsPerPageChange,
  analysisTiming,
  showGroupDetails = false,
  onShowGroupDetails,
  showAccessData = false,
  onShowAccessData,
}) {
  const totalPages = Math.ceil(total / itemsPerPage);
  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, total);

  function getPageNumbers() {
    const pages = [];

    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
      return pages;
    }

    pages.push(1, 2, 3);

    if (currentPage > 5) {
      pages.push("...");
    }

    // páginas próximas da atual, evitando duplicar com o início/fim
    const middleStart = Math.max(4, currentPage - 1);
    const middleEnd = Math.min(totalPages - 1, currentPage + 1);
    for (let i = middleStart; i <= middleEnd; i++) {
      if (!pages.includes(i)) pages.push(i);
    }

    if (currentPage < totalPages - 4) {
      pages.push("...");
    }

    if (!pages.includes(totalPages)) pages.push(totalPages);

    return pages;
  }

  function handlePrev() {
    if (currentPage > 1) onPageChange(currentPage - 1);
  }

  function handleNext() {
    if (currentPage < totalPages) onPageChange(currentPage + 1);
  }

  return (
    <div className="audit-table-footer">
      <span className="audit-table-footer-info">
        {total === 0
          ? "Exibindo 0 resultados"
          : `Exibindo ${startItem}–${endItem} de ${total} resultados`}
      </span>

      {total > 0 && (
        <div className="audit-table-footer-pagination">
          <button
            className="audit-table-footer-arrow"
            onClick={handlePrev}
            disabled={currentPage === 1}
            aria-label="Página anterior"
          >
            ‹
          </button>

          {getPageNumbers().map((page, index) =>
            page === "..." ? (
              <span key={`ellipsis-${index}`} className="audit-table-footer-ellipsis">
                ...
              </span>
            ) : (
              <button
                key={page}
                className={`audit-table-footer-page ${page === currentPage ? "active" : ""}`}
                onClick={() => onPageChange(page)}
              >
                {page}
              </button>
            ),
          )}

          <button
            className="audit-table-footer-arrow"
            onClick={handleNext}
            disabled={currentPage === totalPages}
            aria-label="Próxima página"
          >
            ›
          </button>
        </div>
      )}

      {(analysisTiming || showGroupDetails || showAccessData) && (
        <div
          className="audit-table-footer-timing"
          aria-label={
            showGroupDetails || showAccessData ? "Ações e tempos da análise" : "Tempos da análise"
          }
        >
          {analysisTiming?.groupAnalysisTime && (
            <TimingField label="Tempo do grupo" value={analysisTiming.groupAnalysisTime} />
          )}
          {analysisTiming?.auditorAnalysisTime && (
            <TimingField label="Tempo do auditor" value={analysisTiming.auditorAnalysisTime} />
          )}
          {analysisTiming?.totalAnalysisTime && (
            <TimingField label="Tempo total da análise" value={analysisTiming.totalAnalysisTime} />
          )}
          {showGroupDetails && (
            <button
              type="button"
              className="audit-table-footer-details-button"
              onClick={onShowGroupDetails}
            >
              Detalhes
            </button>
          )}
          {showAccessData && (
            <button
              type="button"
              className="audit-table-footer-access-button"
              onClick={onShowAccessData}
            >
              Visualizar Dados de Acesso
            </button>
          )}
        </div>
      )}

      <div className="audit-table-footer-options">
        <span className="audit-table-footer-record-count">{total} registros encontrados</span>

        <div className="audit-table-footer-per-page">
          <label htmlFor="itemsPerPage">Itens por página:</label>
          <select
            id="itemsPerPage"
            value={itemsPerPage}
            onChange={(e) => onItemsPerPageChange(Number(e.target.value))}
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </div>
      </div>
    </div>
  );
}

function TimingField({ label, value }) {
  return (
    <span className="audit-table-footer-timing-field">
      {label}: <strong>{value}</strong>
    </span>
  );
}

export default AuditTableFooter;
