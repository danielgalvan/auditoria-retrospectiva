import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import useAuditTablePagination from "./useAuditTablePagination";

afterEach(cleanup);

describe("useAuditTablePagination", () => {
  it("paginates and sorts locally, resetting to the first page when sorting changes", async () => {
    const audits = [
      { nrSeqAnalise: 1, responsible: "Charlie" },
      { nrSeqAnalise: 2, responsible: "Alpha" },
      { nrSeqAnalise: 3, responsible: "Bravo" },
    ];
    const { result, rerender } = renderHook(
      ({ sortCriteria }) =>
        useAuditTablePagination(audits, sortCriteria, { initialItemsPerPage: 1 }),
      { initialProps: { sortCriteria: [] } },
    );

    expect(result.current.paginatedAudits).toEqual([audits[0]]);
    await act(() => result.current.setCurrentPage(2));
    expect(result.current.currentPage).toBe(2);
    expect(result.current.paginatedAudits).toEqual([audits[1]]);

    rerender({ sortCriteria: [{ columnId: "responsible", direction: "asc" }] });
    expect(result.current.currentPage).toBe(1);
    expect(result.current.paginatedAudits[0].responsible).toBe("Alpha");

    await act(() => result.current.changeItemsPerPage(2));
    expect(result.current.currentPage).toBe(1);
    expect(result.current.itemsPerPage).toBe(2);
    expect(result.current.paginatedAudits.map(({ responsible }) => responsible)).toEqual([
      "Alpha",
      "Bravo",
    ]);
    act(() => result.current.setPageToFirst());
    expect(result.current.currentPage).toBe(1);
  });

  it("changes server pages only after the requested page has loaded", async () => {
    const audits = [{ nrSeqAnalise: 10 }];
    const onServerPageChange = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    const { result } = renderHook(() =>
      useAuditTablePagination(audits, [], {
        serverPaginated: true,
        onServerPageChange,
        initialPage: 1,
        initialItemsPerPage: 25,
      }),
    );

    expect(result.current.paginatedAudits).toBe(audits);
    await act(() => result.current.setCurrentPage(2));
    expect(result.current.currentPage).toBe(1);
    await act(() => result.current.setCurrentPage(3));
    expect(onServerPageChange).toHaveBeenCalledWith(3, 25);
    expect(result.current.currentPage).toBe(3);

    onServerPageChange.mockResolvedValueOnce(false);
    await act(() => result.current.changeItemsPerPage(50));
    expect(result.current.itemsPerPage).toBe(25);
    onServerPageChange.mockResolvedValueOnce(true);
    await act(() => result.current.changeItemsPerPage(50));
    expect(onServerPageChange).toHaveBeenLastCalledWith(1, 50);
    expect(result.current.itemsPerPage).toBe(50);
    expect(result.current.currentPage).toBe(1);
  });

  it("does not change a server page when the page callback is missing", async () => {
    const { result } = renderHook(() =>
      useAuditTablePagination([], [], { serverPaginated: true, initialPage: 4 }),
    );

    await act(() => result.current.setCurrentPage(5));
    expect(result.current.currentPage).toBe(4);
    await act(() => result.current.changeItemsPerPage(20));
    expect(result.current.currentPage).toBe(4);
    expect(result.current.itemsPerPage).toBe(10);
  });
});
