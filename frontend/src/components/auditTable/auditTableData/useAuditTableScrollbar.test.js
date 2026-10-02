import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import useAuditTableScrollbar from "./useAuditTableScrollbar";

const emptyAudits = [];

function createTableElements({ scrollWidth = 600, clientWidth = 240 } = {}) {
  const wrapper = document.createElement("div");
  wrapper.className = "audit-table-data";
  const container = document.createElement("div");
  const table = document.createElement("table");
  Object.defineProperty(table, "scrollWidth", { configurable: true, value: scrollWidth });
  Object.defineProperties(container, {
    scrollWidth: { configurable: true, value: scrollWidth },
    clientWidth: { configurable: true, value: clientWidth },
  });
  container.getBoundingClientRect = () => ({ left: 20, right: 260, top: 10, bottom: 400 });
  const footer = document.createElement("div");
  footer.className = "audit-table-footer";
  footer.getBoundingClientRect = () => ({ top: 300 });
  wrapper.append(container, footer);
  container.append(table);
  return { container, table };
}

describe("useAuditTableScrollbar", () => {
  it("tracks an overflowing visible table and synchronizes both scrollbars", () => {
    const { container, table } = createTableElements();
    const containerRef = { current: container };
    const tableRef = { current: table };
    const { result } = renderHook(() =>
      useAuditTableScrollbar(emptyAudits, containerRef, tableRef),
    );

    expect(result.current.scrollbar).toMatchObject({
      visible: true,
      left: 20,
      contentWidth: 600,
    });

    const fixedScrollbar = document.createElement("div");
    result.current.fixedScrollbarRef.current = fixedScrollbar;
    act(() => result.current.syncTableScroll({ currentTarget: { scrollLeft: 90 } }));
    expect(fixedScrollbar.scrollLeft).toBe(90);

    act(() => result.current.syncFixedScrollbar({ currentTarget: { scrollLeft: 145 } }));
    expect(container.scrollLeft).toBe(145);
  });

  it("hides the fixed scrollbar when the table fits its container", () => {
    const { container, table } = createTableElements({ scrollWidth: 240, clientWidth: 240 });
    const containerRef = { current: container };
    const tableRef = { current: table };
    const { result } = renderHook(() =>
      useAuditTableScrollbar(emptyAudits, containerRef, tableRef),
    );

    expect(result.current.scrollbar.visible).toBe(false);
  });
});
