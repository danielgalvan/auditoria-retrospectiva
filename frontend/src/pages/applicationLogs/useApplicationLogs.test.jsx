import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getApplicationLogs } from "../../services/observability/applicationLogsService";
import { useApplicationLogs } from "./useApplicationLogs";

vi.mock("../../services/observability/applicationLogsService", () => ({
  getApplicationLogs: vi.fn(),
}));

const page = (items, total = items.length, offset = 0) => ({
  items,
  total,
  offset,
  limit: 50,
});

beforeEach(() => {
  vi.resetAllMocks();
  getApplicationLogs.mockResolvedValue(page([]));
});
afterEach(() => cleanup());

describe("useApplicationLogs", () => {
  it("ignora a resposta anterior aos filtros aplicados e permite expandir/recolher eventos", async () => {
    let previousRequest;
    getApplicationLogs
      .mockReturnValueOnce(
        new Promise((resolve) => {
          previousRequest = resolve;
        }),
      )
      .mockResolvedValueOnce(page([{ sequence: 2, action: "audit_search_performed" }]));
    const { result } = renderHook(useApplicationLogs);

    act(() => {
      result.current.updateFilter("category", "ACCESS");
      result.current.applyFilters({ preventDefault: vi.fn() });
    });
    await waitFor(() =>
      expect(result.current.logs).toEqual([{ sequence: 2, action: "audit_search_performed" }]),
    );
    await act(async () => previousRequest(page([{ sequence: 1, action: "login_succeeded" }])));
    expect(result.current.logs).toEqual([{ sequence: 2, action: "audit_search_performed" }]);

    act(() => result.current.toggleLog("2"));
    expect(result.current.expandedLogs).toEqual(["2"]);
    act(() => result.current.toggleLog("2"));
    expect(result.current.expandedLogs).toEqual([]);
  });

  it("recupera uma falha e busca a próxima página", async () => {
    getApplicationLogs.mockRejectedValueOnce(Object.assign(new Error("offline"), { status: 503 }));
    const { result } = renderHook(useApplicationLogs);
    await waitFor(() => expect(result.current.error).toMatch(/carregar/));

    getApplicationLogs.mockResolvedValueOnce(page([{ sequence: 1 }], 51));
    act(() => result.current.applyFilters({ preventDefault: vi.fn() }));
    await waitFor(() => expect(result.current.logs).toEqual([{ sequence: 1 }]));
    expect(result.current.error).toBe("");

    getApplicationLogs.mockResolvedValueOnce(page([{ sequence: 51 }], 51, 50));
    act(() => result.current.changePage(50));
    await waitFor(() => expect(result.current.logs).toEqual([{ sequence: 51 }]));
    expect(getApplicationLogs).toHaveBeenLastCalledWith(result.current.filters, {
      offset: 50,
      limit: 50,
    });
  });
});
