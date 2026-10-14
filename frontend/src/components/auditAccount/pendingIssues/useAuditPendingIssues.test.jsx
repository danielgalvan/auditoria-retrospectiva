import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditPendingIssues } from "../../../services/audit/pendingIssues/auditPendingIssuesService";
import { useAuditPendingIssues } from "./useAuditPendingIssues";

vi.mock("../../../services/audit/pendingIssues/auditPendingIssuesService", () => ({
  getAuditPendingIssues: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("useAuditPendingIssues", () => {
  it("carrega os registros, conta estados e atualiza ao solicitar refresh", async () => {
    getAuditPendingIssues
      .mockResolvedValueOnce({
        items: [
          { accountNumber: "1", procedureAccountId: "10", resolved: false },
          { accountNumber: "1", procedureAccountId: "10", resolved: true },
        ],
        isFinalized: false,
      })
      .mockResolvedValueOnce({ items: [], isFinalized: true });
    const { result } = renderHook(() => useAuditPendingIssues("9885"));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.counts["1:P:10:"]).toBe(2);
    expect(result.current.isFinalized).toBe(false);

    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.isFinalized).toBe(true));
    expect(result.current.items).toEqual([]);
    expect(getAuditPendingIssues).toHaveBeenCalledTimes(2);
  });

  it("não mantém itens da análise anterior enquanto a próxima carrega", async () => {
    getAuditPendingIssues
      .mockResolvedValueOnce({
        items: [{ accountNumber: "1", procedureAccountId: "10" }],
        isFinalized: false,
      })
      .mockReturnValueOnce(new Promise(() => {}));
    const { result, rerender } = renderHook(
      ({ auditNumber }) => useAuditPendingIssues(auditNumber),
      {
        initialProps: { auditNumber: "9885" },
      },
    );
    await waitFor(() => expect(result.current.items).toHaveLength(1));

    rerender({ auditNumber: "9886" });

    expect(result.current.items).toEqual([]);
    expect(result.current.counts).toEqual({});
    expect(result.current.isLoading).toBe(true);
  });
});
