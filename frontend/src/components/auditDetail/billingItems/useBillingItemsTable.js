import { useCallback, useEffect, useRef, useState } from "react";

/** Controla seleção, paginação e barra horizontal da grade de itens faturados. */
export function useBillingItemsTable(items, transactionId) {
  const containerRef = useRef(null);
  const tableRef = useRef(null);
  const fixedScrollbarRef = useRef(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [scrollbar, setScrollbar] = useState({
    visible: false,
    left: 0,
    right: 0,
    bottom: 0,
    contentWidth: 0,
  });
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedItems = items.slice(startIndex, startIndex + itemsPerPage);
  const selectedItemNumber =
    selectedItem?.transactionId === transactionId &&
    items.some((item) => item.number === selectedItem.number)
      ? selectedItem.number
      : (items[0]?.number ?? null);
  const selectedItemData = items.find((item) => item.number === selectedItemNumber);
  const setContainerRef = useCallback((node) => {
    containerRef.current = node;
  }, []);
  const setTableRef = useCallback((node) => {
    tableRef.current = node;
  }, []);
  const setFixedScrollbarRef = useCallback((node) => {
    fixedScrollbarRef.current = node;
  }, []);

  useEffect(() => {
    function updateScrollbar() {
      const container = containerRef.current;
      const table = tableRef.current;
      if (!container || !table) return;
      const rect = container.getBoundingClientRect();
      const footerRect = container
        .closest(".billing-items-card")
        ?.querySelector(".audit-table-footer")
        ?.getBoundingClientRect();
      const rowRect = table.querySelector("tbody tr")?.getBoundingClientRect();
      setScrollbar({
        visible:
          container.scrollWidth > container.clientWidth &&
          rowRect &&
          rowRect.top >= 0 &&
          rowRect.bottom <= window.innerHeight,
        left: rect.left,
        right: Math.max(window.innerWidth - rect.right, 0),
        bottom: footerRect ? Math.max(window.innerHeight - footerRect.top, 0) : 0,
        contentWidth: table.scrollWidth,
      });
    }
    updateScrollbar();
    const observer = new ResizeObserver(updateScrollbar);
    observer.observe(containerRef.current);
    window.addEventListener("resize", updateScrollbar);
    window.addEventListener("scroll", updateScrollbar, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateScrollbar);
      window.removeEventListener("scroll", updateScrollbar, true);
    };
  }, [items]);

  return {
    setContainerRef,
    setFixedScrollbarRef,
    setTableRef,
    scrollbar,
    paginatedItems,
    currentPage,
    itemsPerPage,
    selectedItemNumber,
    selectedGuideNumber: selectedItemData?.guideSequence ?? null,
    selectedProtocolNumber: selectedItemData?.protocolNumber ?? null,
    selectItem: (number) => setSelectedItem({ transactionId, number }),
    setCurrentPage,
    setItemsPerPage: (value) => {
      setItemsPerPage(value);
      setCurrentPage(1);
    },
    syncTableScroll: (event) => {
      if (fixedScrollbarRef.current)
        fixedScrollbarRef.current.scrollLeft = event.currentTarget.scrollLeft;
    },
    syncFixedScrollbar: (event) => {
      if (containerRef.current) containerRef.current.scrollLeft = event.currentTarget.scrollLeft;
    },
  };
}
