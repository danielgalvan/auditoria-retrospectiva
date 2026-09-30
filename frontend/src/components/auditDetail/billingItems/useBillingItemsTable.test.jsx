import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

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
    window.sessionStorage.clear();
  });
  afterEach(() => {
    window.sessionStorage.clear();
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
