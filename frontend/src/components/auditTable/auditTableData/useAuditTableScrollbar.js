import { useEffect, useRef, useState } from "react";

export default function useAuditTableScrollbar(audits, containerRef, tableRef) {
  const fixedScrollbarRef = useRef(null);
  const [scrollbar, setScrollbar] = useState({
    visible: false,
    left: 0,
    right: 0,
    bottom: 0,
    contentWidth: 0,
  });

  useEffect(() => {
    function updateScrollbar() {
      const container = containerRef.current;
      const table = tableRef.current;

      if (!container || !table) return;

      const rect = container.getBoundingClientRect();
      const footer = container.closest(".audit-table-data")?.querySelector(".audit-table-footer");
      const footerRect = footer?.getBoundingClientRect();
      const visible =
        container.scrollWidth > container.clientWidth &&
        rect.top < window.innerHeight &&
        rect.bottom > 0;

      setScrollbar({
        visible,
        left: rect.left,
        right: Math.max(window.innerWidth - rect.right, 0),
        bottom: footerRect ? Math.max(window.innerHeight - footerRect.top, 0) : 0,
        contentWidth: table.scrollWidth,
      });
    }

    updateScrollbar();

    const resizeObserver = new ResizeObserver(updateScrollbar);
    resizeObserver.observe(containerRef.current);
    resizeObserver.observe(tableRef.current);
    window.addEventListener("resize", updateScrollbar);
    window.addEventListener("scroll", updateScrollbar, true);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateScrollbar);
      window.removeEventListener("scroll", updateScrollbar, true);
    };
  }, [audits, containerRef, tableRef]);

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

  return {
    containerRef,
    tableRef,
    fixedScrollbarRef,
    scrollbar,
    syncTableScroll,
    syncFixedScrollbar,
  };
}
