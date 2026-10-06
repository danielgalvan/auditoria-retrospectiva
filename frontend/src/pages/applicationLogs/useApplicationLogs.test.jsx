import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearApplicationLogs, getApplicationLogs } from "../../services/applicationLogsService";
import { useApplicationLogs } from "./useApplicationLogs";

vi.mock("../../services/applicationLogsService", () => ({
  clearApplicationLogs: vi.fn(),
  getApplicationLogs: vi.fn(),
}));
beforeEach(() => {
  vi.resetAllMocks();
  getApplicationLogs.mockResolvedValue([]);
  clearApplicationLogs.mockResolvedValue({});
});
afterEach(() => cleanup());

describe("useApplicationLogs", () => {
  it("ignora a resposta da categoria anterior e permite expandir/recolher registros", async () => {
    let old;
    getApplicationLogs
      .mockReturnValueOnce(
        new Promise((resolve) => {
          old = resolve;
        }),
      )
      .mockResolvedValue([{ event: "query" }]);
    const { result } = renderHook(useApplicationLogs);
    act(() => result.current.setCategory("query"));
    await waitFor(() => expect(result.current.logs).toEqual([{ event: "query" }]));
    await act(async () => old([{ event: "error" }]));
    expect(result.current.logs).toEqual([{ event: "query" }]);
    act(() => result.current.toggleLog("query"));
    expect(result.current.expandedLogs).toEqual(["query"]);
    act(() => result.current.toggleLog("query"));
    expect(result.current.expandedLogs).toEqual([]);
  });

  it("informa falhas de carga/limpeza e mantém registros para nova tentativa", async () => {
    getApplicationLogs.mockRejectedValueOnce(new Error("offline"));
    const { result } = renderHook(useApplicationLogs);
    await waitFor(() => expect(result.current.error).toMatch(/carregar/));
    getApplicationLogs.mockResolvedValue([{ event: "access" }]);
    act(() => result.current.setCategory("access"));
    await waitFor(() => expect(result.current.logs).toHaveLength(1));
    clearApplicationLogs.mockRejectedValueOnce(new Error("offline"));
    await act(async () => result.current.clearLogs());
    expect(result.current.error).toMatch(/limpar/);
    expect(result.current.logs).toHaveLength(1);
    expect(result.current.isClearing).toBe(false);
    await act(async () => result.current.clearLogs());
    expect(clearApplicationLogs).toHaveBeenLastCalledWith("access");
    expect(result.current.logs).toEqual([]);
    expect(result.current.error).toBe("");
  });
});
