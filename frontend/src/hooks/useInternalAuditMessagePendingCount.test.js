import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getInternalAuditMessagePendingCount } from "../services/internalAuditMessagesService";
import { useInternalAuditMessagePendingCount } from "./useInternalAuditMessagePendingCount";

vi.mock("../services/internalAuditMessagesService", () => ({
  getInternalAuditMessagePendingCount: vi.fn(),
}));

afterEach(() => cleanup());

describe("useInternalAuditMessagePendingCount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("consulta e expõe somente as pendências da análise informada", async () => {
    getInternalAuditMessagePendingCount.mockResolvedValue({ pendingCount: 3 });
    const { result, rerender } = renderHook(
      ({ analysisSequence }) => useInternalAuditMessagePendingCount(analysisSequence),
      { initialProps: { analysisSequence: "9885" } },
    );

    await waitFor(() => expect(result.current.pendingCount).toBe(3));
    expect(getInternalAuditMessagePendingCount).toHaveBeenCalledWith("9885");

    getInternalAuditMessagePendingCount.mockResolvedValueOnce({ pendingCount: 1 });
    rerender({ analysisSequence: "9886" });
    await waitFor(() => expect(result.current.pendingCount).toBe(1));
    expect(getInternalAuditMessagePendingCount).toHaveBeenLastCalledWith("9886");
  });

  it("mantém o contador zerado quando a consulta falha", async () => {
    getInternalAuditMessagePendingCount.mockRejectedValue(new Error("Falha de conexão"));
    const { result } = renderHook(() => useInternalAuditMessagePendingCount("9885"));

    await waitFor(() => expect(getInternalAuditMessagePendingCount).toHaveBeenCalledWith("9885"));
    expect(result.current.pendingCount).toBe(0);
  });
});
