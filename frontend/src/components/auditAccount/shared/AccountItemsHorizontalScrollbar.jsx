import { useEffect, useRef } from "react";

import "./AccountItemsHorizontalScrollbar.css";

function AccountItemsHorizontalScrollbar() {
  const scrollbarRef = useRef(null);
  const spacerRef = useRef(null);

  useEffect(() => {
    const scrollbar = scrollbarRef.current;
    const spacer = spacerRef.current;
    const scope = scrollbar?.closest(".audit-account-tab-content");
    if (!scrollbar || !spacer || !scope) return undefined;

    const scheduleFrame =
      window.requestAnimationFrame?.bind(window) ??
      ((callback) => window.setTimeout(callback, 0));
    const cancelFrame =
      window.cancelAnimationFrame?.bind(window) ?? window.clearTimeout.bind(window);
    let tableScrollAreas = [];
    let animationFrame = 0;

    const getTableMaxScrollLeft = (area) => {
      const table = area.querySelector("table");
      const tableWidth = table?.getBoundingClientRect().width ?? 0;

      return Math.max(
        0,
        area.scrollWidth - area.clientWidth,
        tableWidth - area.clientWidth,
      );
    };

    const syncTables = () => {
      const scrollLeft = scrollbar.scrollLeft;
      tableScrollAreas.forEach((area) => {
        if (area.scrollLeft !== scrollLeft) area.scrollLeft = scrollLeft;
      });
    };

    const updateLayout = () => {
      tableScrollAreas = Array.from(scope.querySelectorAll(".account-item-table-scroll"));
      const tableScrollOffsets = tableScrollAreas.map(getTableMaxScrollLeft);
      const maxTableScrollLeft = Math.max(0, ...tableScrollOffsets);
      const hasOverflow = tableScrollOffsets.some((offset) => offset > 1);

      const footer = scope.querySelector(".account-footer");
      const scopeBounds = scope.getBoundingClientRect();
      const tableBounds = tableScrollAreas
        .map((area) => area.getBoundingClientRect())
        .filter((bounds) => bounds.width > 0 && bounds.height > 0);
      const tableLeft = tableBounds.length
        ? Math.min(...tableBounds.map((bounds) => bounds.left))
        : scopeBounds.left;
      const tableRight = tableBounds.length
        ? Math.max(...tableBounds.map((bounds) => bounds.right))
        : scopeBounds.right;
      const left = Math.max(0, scopeBounds.left, tableLeft);
      const right = Math.min(window.innerWidth, scopeBounds.right, tableRight);
      const width = Math.max(0, right - left);
      const footerTop = footer?.getBoundingClientRect().top ?? window.innerHeight - 8;

      scrollbar.style.left = `${left}px`;
      scrollbar.style.width = `${width}px`;
      scrollbar.style.bottom = `${Math.max(0, window.innerHeight - footerTop + 4)}px`;
      spacer.style.width = `${width + maxTableScrollLeft}px`;
      scrollbar.hidden = !hasOverflow;

      cancelFrame(animationFrame);
      animationFrame = scheduleFrame(() => {
        const maxScrollLeft = Math.max(0, scrollbar.scrollWidth - scrollbar.clientWidth);
        if (scrollbar.scrollLeft > maxScrollLeft) scrollbar.scrollLeft = maxScrollLeft;
        syncTables();
      });
    };

    scrollbar.addEventListener("scroll", syncTables, { passive: true });
    window.addEventListener("resize", updateLayout);

    const mutationObserver = new MutationObserver(updateLayout);
    mutationObserver.observe(scope, {
      childList: true,
      characterData: true,
      subtree: true,
    });

    const resizeObserver =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateLayout);
    resizeObserver?.observe(scope);

    updateLayout();

    return () => {
      cancelFrame(animationFrame);
      scrollbar.removeEventListener("scroll", syncTables);
      window.removeEventListener("resize", updateLayout);
      mutationObserver.disconnect();
      resizeObserver?.disconnect();
    };
  }, []);

  return (
    <div
      ref={scrollbarRef}
      className="account-items-shared-scrollbar"
      role="region"
      aria-label="Rolagem horizontal compartilhada das contas"
      tabIndex={0}
      hidden
    >
      <div ref={spacerRef} aria-hidden="true" />
    </div>
  );
}

export default AccountItemsHorizontalScrollbar;
