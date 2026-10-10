import { applicationState } from "../../../../state/applicationState";
import { useCallback, useEffect, useRef, useState } from "react";

import { sortBillingItems } from "./sorting/billingItemSorting";

/** Controla seleção, paginação e barra horizontal da grade de itens faturados. */
export function useBillingItemsTable(items, auditNumber, columnPreference = {}) {
  const { setSort: onSortChange, sortColumnId, sortDirection } = columnPreference;
  const containerRef = useRef(null);
  const tableRef = useRef(null);
  const fixedScrollbarRef = useRef(null);
  const [preferences, setPreferences] = useState(() => loadTablePreferences(auditNumber));
  const [scrollbar, setScrollbar] = useState({
    visible: false,
    left: 0,
    right: 0,
    bottom: 0,
    contentWidth: 0,
  });
  const totalPages = Math.max(Math.ceil(items.length / preferences.itemsPerPage), 1);
  const currentPage = Math.min(preferences.currentPage, totalPages);
  const startIndex = (currentPage - 1) * preferences.itemsPerPage;
  const orderedItems = sortBillingItems(items, sortColumnId, sortDirection);
  const paginatedItems = orderedItems.slice(startIndex, startIndex + preferences.itemsPerPage);
  const selectedItemData =
    items.find((item) => String(item.number) === preferences.selectedItemNumber) || items[0];
  const selectedItemNumber = selectedItemData?.number ?? null;
  const setContainerRef = useCallback((node) => {
    containerRef.current = node;
  }, []);
  const setTableRef = useCallback((node) => {
    tableRef.current = node;
  }, []);
  const setFixedScrollbarRef = useCallback((node) => {
    fixedScrollbarRef.current = node;
  }, []);

  const updatePreferences = useCallback(
    (changes) => {
      setPreferences((current) => {
        const next = { ...current, ...changes };
        saveTablePreferences(auditNumber, next);
        return next;
      });
    },
    [auditNumber],
  );
  const setSort = useCallback(
    (sortColumnId, sortDirection) => {
      if (!onSortChange) return;
      onSortChange(sortColumnId, sortDirection);
      updatePreferences({ currentPage: 1 });
    },
    [onSortChange, updatePreferences],
  );
  const clearSort = useCallback(() => {
    onSortChange?.(null, null);
    updatePreferences({ currentPage: 1 });
  }, [onSortChange, updatePreferences]);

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
    observer.observe(tableRef.current);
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
    itemsPerPage: preferences.itemsPerPage,
    sortColumnId: sortColumnId || null,
    sortDirection: sortDirection || null,
    selectedItemNumber,
    selectedGuideNumber: selectedItemData?.guideSequence ?? null,
    selectedProtocolNumber: selectedItemData?.protocolNumber ?? null,
    selectItem: (number) => updatePreferences({ selectedItemNumber: String(number) }),
    setCurrentPage: (currentPage) => updatePreferences({ currentPage }),
    setItemsPerPage: (value) => {
      updatePreferences({ itemsPerPage: value, currentPage: 1 });
    },
    setSort,
    clearSort,
    syncTableScroll: (event) => {
      if (fixedScrollbarRef.current)
        fixedScrollbarRef.current.scrollLeft = event.currentTarget.scrollLeft;
    },
    syncFixedScrollbar: (event) => {
      if (containerRef.current) containerRef.current.scrollLeft = event.currentTarget.scrollLeft;
    },
  };
}

function loadTablePreferences(auditNumber) {
  const defaults = {
    selectedItemNumber: null,
    currentPage: 1,
    itemsPerPage: 10,
  };
  if (!auditNumber) return defaults;

  try {
    const saved = JSON.parse(applicationState.get(getStorageKey(auditNumber)) || "null");
    return {
      selectedItemNumber: saved?.selectedItemNumber || null,
      currentPage:
        Number.isInteger(saved?.currentPage) && saved.currentPage > 0 ? saved.currentPage : 1,
      itemsPerPage:
        Number.isInteger(saved?.itemsPerPage) && saved.itemsPerPage > 0 ? saved.itemsPerPage : 10,
    };
  } catch {
    return defaults;
  }
}

function saveTablePreferences(auditNumber, preferences) {
  if (!auditNumber) return;

  try {
    applicationState.set(getStorageKey(auditNumber), JSON.stringify(preferences));
  } catch {
    // A seleção continua disponível enquanto a tela atual estiver montada.
  }
}

function getStorageKey(auditNumber) {
  return `audit-billing-items-table:${auditNumber}`;
}
