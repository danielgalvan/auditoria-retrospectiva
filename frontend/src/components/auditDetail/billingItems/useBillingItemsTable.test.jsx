import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { useBillingItemsTable } from "./useBillingItemsTable";

const items = Array.from({ length: 12 }, (_, index) => ({ number: 100 + index }));

describe("useBillingItemsTable", () => {
  beforeEach(() => window.sessionStorage.clear());
  afterEach(() => window.sessionStorage.clear());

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
});
