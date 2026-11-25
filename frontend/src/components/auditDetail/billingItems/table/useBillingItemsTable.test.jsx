import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useBillingItemsTable } from "./useBillingItemsTable";

const items = Array.from({ length: 12 }, (_, index) => ({ number: 100 + index }));

function useTableWithSortPreference() {
  const [sort, setSort] = useState({ sortColumnId: null, sortDirection: null });
  const preference = {
    sortColumnId: sort.sortColumnId,
    sortDirection: sort.sortDirection,
    setSort: (sortColumnId, sortDirection) => setSort({ sortColumnId, sortDirection }),
  };
  return useBillingItemsTable(items, "9885", preference);
}

describe("useBillingItemsTable", () => {
  beforeEach(() => {
    globalThis.applicationState.clear();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    globalThis.applicationState.clear();
  });

  it("sincroniza as barras horizontais e as esconde quando não há overflow", () => {
    function Harness() {
      const table = useBillingItemsTable(items, "9885");
      return (
        <section className="billing-items-card">
          <div
            ref={(node) => table.setContainerRef(node)}
            data-testid="container"
            onScroll={(event) => table.syncTableScroll(event)}
          >
            <table ref={(node) => table.setTableRef(node)}>
              <tbody>
                <tr>
                  <td>Item</td>
                </tr>
              </tbody>
            </table>
          </div>
          <footer className="audit-table-footer" />
          <div
            ref={(node) => table.setFixedScrollbarRef(node)}
            data-testid="scrollbar"
            onScroll={(event) => table.syncFixedScrollbar(event)}
          />
          <output>{JSON.stringify(table.scrollbar)}</output>
        </section>
      );
    }
    const { container } = render(<Harness />);
    const viewport = screen.getByTestId("container");
    const table = container.querySelector("table");
    const row = table.querySelector("tr");
    Object.defineProperty(viewport, "scrollWidth", { value: 600 });
    Object.defineProperty(viewport, "clientWidth", { value: 300, configurable: true });
    Object.defineProperty(table, "scrollWidth", { value: 600 });
    vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue({ left: 20, right: 320 });
    vi.spyOn(row, "getBoundingClientRect").mockReturnValue({ top: 50, bottom: 90 });
    vi.spyOn(container.querySelector("footer"), "getBoundingClientRect").mockReturnValue({
      top: 700,
    });
    fireEvent(window, new Event("resize"));
    expect(JSON.parse(container.querySelector("output").textContent)).toMatchObject({
      visible: true,
      left: 20,
      contentWidth: 600,
    });
    viewport.scrollLeft = 45;
    fireEvent.scroll(viewport);
    const scrollbar = screen.getByTestId("scrollbar");
    expect(scrollbar.scrollLeft).toBe(45);
    scrollbar.scrollLeft = 90;
    fireEvent.scroll(scrollbar);
    expect(viewport.scrollLeft).toBe(90);
    Object.defineProperty(viewport, "clientWidth", { value: 600 });
    fireEvent(window, new Event("resize"));
    expect(JSON.parse(container.querySelector("output").textContent).visible).toBe(false);
  });

  it("recupera padrões ao receber preferência inválida e funciona sem análise", () => {
    globalThis.applicationState.set("audit-billing-items-table:9885", "invalid json");
    const first = renderHook(() => useBillingItemsTable(items, "9885"));
    expect(first.result.current.itemsPerPage).toBe(10);
    first.unmount();
    const { result } = renderHook(() => useBillingItemsTable(items));
    act(() => result.current.setItemsPerPage(5));
    expect(result.current.paginatedItems).toHaveLength(5);
  });

  it("restaura conta, página e quantidade ao remontar a grade", () => {
    const { result, unmount } = renderHook(() => useBillingItemsTable(items, "9885"));

    act(() => {
      result.current.setItemsPerPage(5);
      result.current.setCurrentPage(3);
      result.current.selectItem(111);
    });
    unmount();

    const { result: restored } = renderHook(() => useBillingItemsTable(items, "9885"));

    expect(restored.current.selectedItemNumber).toBe(111);
    expect(restored.current.currentPage).toBe(3);
    expect(restored.current.itemsPerPage).toBe(5);
    expect(restored.current.paginatedItems).toEqual([{ number: 110 }, { number: 111 }]);
  });

  it("seleciona a conta da guia aberta e navega até a página que a contém", () => {
    const { result } = renderHook(() => useBillingItemsTable(items, "9885", {}, [111]));

    expect(result.current.selectedItemNumber).toBe(111);
    expect(result.current.currentPage).toBe(2);
    expect(result.current.paginatedItems).toEqual([{ number: 110 }, { number: 111 }]);
    expect(globalThis.applicationState.get("audit-billing-items-table:9885")).toBeNull();

    act(() => result.current.selectItem(100));
    expect(result.current.selectedItemNumber).toBe(100);
    expect(
      JSON.parse(globalThis.applicationState.get("audit-billing-items-table:9885"))
        .selectedItemNumber,
    ).toBe("100");
  });

  it("não seleciona outra conta quando a guia solicitada não está na análise", () => {
    const { result } = renderHook(() => useBillingItemsTable(items, "9885", {}, [999]));

    expect(result.current.selectedItemNumber).toBeNull();
  });

  it("não presume qual conta auditar quando a guia reúne mais de uma conta", () => {
    const { result } = renderHook(() => useBillingItemsTable(items, "9885", {}, [110, 111]));

    expect(result.current.selectedItemNumber).toBeNull();
    expect(result.current.currentPage).toBe(2);
    expect(result.current.paginatedItems).toEqual([{ number: 110 }, { number: 111 }]);
  });

  it("ordena todos os itens antes da paginação e retorna à primeira página", () => {
    const { result } = renderHook(useTableWithSortPreference);

    act(() => {
      result.current.setItemsPerPage(5);
      result.current.setCurrentPage(3);
    });
    expect(result.current.currentPage).toBe(3);

    act(() => result.current.setSort("number", "desc"));

    expect(result.current.currentPage).toBe(1);
    expect(result.current.paginatedItems.map(({ number }) => number)).toEqual([
      111, 110, 109, 108, 107,
    ]);

    act(() => result.current.clearSort());

    expect(result.current.currentPage).toBe(1);
    expect(result.current.paginatedItems.map(({ number }) => number)).toEqual([
      100, 101, 102, 103, 104,
    ]);
  });

  it("usa os critérios de ordenação fornecidos pela preferência compartilhada", () => {
    const { result } = renderHook(useTableWithSortPreference);
    act(() => result.current.setSort("number", "desc"));

    expect(result.current.sortColumnId).toBe("number");
    expect(result.current.paginatedItems.map(({ number }) => number)).toEqual([
      111, 110, 109, 108, 107, 106, 105, 104, 103, 102,
    ]);
  });
});
