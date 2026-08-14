import { useEffect, useRef, useState } from "react";

import AuditTableFooter from "../../auditTable/auditTableFooter/AuditTableFooter";

import "./BillingItems.css";

function BillingItems({ items }) {
  const containerRef = useRef(null);
  const tableRef = useRef(null);
  const fixedScrollbarRef = useRef(null);
  const [selectedItemNumber, setSelectedItemNumber] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [scrollbar, setScrollbar] = useState({ visible: false, left: 0, right: 0, bottom: 0, contentWidth: 0 });

  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedItems = items.slice(startIndex, startIndex + itemsPerPage);

  useEffect(() => {
    function updateScrollbar() {
      const container = containerRef.current;
      const table = tableRef.current;

      if (!container || !table) return;

      const rect = container.getBoundingClientRect();
      const footer = container
        .closest(".billing-items-card")
        ?.querySelector(".audit-table-footer");
      const footerRect = footer?.getBoundingClientRect();
      const firstRow = table.querySelector("tbody tr");
      const firstRowRect = firstRow?.getBoundingClientRect();
      const visible =
        container.scrollWidth > container.clientWidth &&
        firstRowRect &&
        firstRowRect.top >= 0 &&
        firstRowRect.bottom <= window.innerHeight;

      setScrollbar({
        visible,
        left: rect.left,
        right: Math.max(window.innerWidth - rect.right, 0),
        bottom: footerRect
          ? Math.max(window.innerHeight - footerRect.top, 0)
          : 0,
        contentWidth: table.scrollWidth,
      });
    }

    updateScrollbar();

    const resizeObserver = new ResizeObserver(updateScrollbar);
    resizeObserver.observe(containerRef.current);
    window.addEventListener("resize", updateScrollbar);
    window.addEventListener("scroll", updateScrollbar, true);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateScrollbar);
      window.removeEventListener("scroll", updateScrollbar, true);
    };
  }, [items]);

  function syncTableScroll(event) {
    if (fixedScrollbarRef.current) {
      fixedScrollbarRef.current.scrollLeft = event.currentTarget.scrollLeft;
    }
  }

  function syncFixedScrollbar(event) {
    if (containerRef.current) {
      containerRef.current.scrollLeft = event.currentTarget.scrollLeft;
    }
  }

  function handleItemsPerPageChange(value) {
    setItemsPerPage(value);
    setCurrentPage(1);
  }

  return (
    <section className="billing-items-card">
      <div className="billing-items-header">
        <h2>Itens faturados</h2>

        <div className="billing-items-header-actions">
          <span className="record-count">
            {items.length} registros encontrados
          </span>

          <button
            type="button"
            className="refresh-button"
          >
            ↻ Atualizar
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="billing-items-table-container"
        onScroll={syncTableScroll}
      >
        <table ref={tableRef} className="billing-items-table">
          <thead>
            <tr>
              <th>Avisos</th>
              <th>Nº</th>
              <th>Lote</th>
              <th>Tipo</th>
              <th>Prestador</th>
              <th>Vlr. original</th>
              <th>Vlr. vigente</th>
              <th>Vlr. glosado</th>
              <th>Ações</th>
            </tr>
          </thead>

          <tbody>
            {paginatedItems.map((item) => {
              const isSelected = item.number === selectedItemNumber;

              return (
              <tr
                key={item.number}
                className={`billing-items-row${isSelected ? " is-selected" : ""}`}
                onClick={() => setSelectedItemNumber(item.number)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelectedItemNumber(item.number);
                  }
                }}
                tabIndex={0}
                aria-selected={isSelected}
              >
                <td className={`notice-cell ${item.notice || ""}`}>
                  {getNoticeIcon(item.notice)}
                </td>

                <td>{item.number}</td>
                <td>{item.batch}</td>
                <td>{item.type}</td>
                <td>{item.provider}</td>
                <td>{item.originalValue}</td>
                <td>{item.currentValue}</td>

                <td
                  className={
                    item.auditedValue === "R$ 0,00"
                      ? ""
                      : "discount-value"
                  }
                >
                  {item.auditedValue}
                </td>

                <td>
                  <button
                    type="button"
                    className="item-action"
                    aria-label={`Abrir item ${item.number}`}
                  >
                    ◫
                  </button>
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <AuditTableFooter
        total={items.length}
        currentPage={currentPage}
        itemsPerPage={itemsPerPage}
        onPageChange={setCurrentPage}
        onItemsPerPageChange={handleItemsPerPageChange}
      />

      {scrollbar.visible && (
        <div
          ref={fixedScrollbarRef}
          className="billing-items-fixed-scrollbar"
          style={{
            left: scrollbar.left,
            right: scrollbar.right,
            bottom: scrollbar.bottom,
          }}
          onScroll={syncFixedScrollbar}
          aria-label="Rolagem horizontal dos itens faturados"
          tabIndex={0}
        >
          <div style={{ width: scrollbar.contentWidth }} />
        </div>
      )}
    </section>
  );
}

function getNoticeIcon(notice) {
  if (notice === "warning") {
    return "⚠";
  }

  if (notice === "error") {
    return "⊗";
  }

  return "";
}

export default BillingItems;
