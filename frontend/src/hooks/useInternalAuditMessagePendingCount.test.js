import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getInternalAuditMessageNotificationCounts } from "../services/messages/internal/internalAuditMessagesService";
import { useInternalAuditMessagePendingCount } from "./useInternalAuditMessagePendingCount";

vi.mock("../services/messages/internal/internalAuditMessagesService", () => ({
  getInternalAuditMessageNotificationCounts: vi.fn(),
}));

afterEach(() => cleanup());

describe("useInternalAuditMessagePendingCount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("consulta e expõe as contagens da análise informada", async () => {
    getInternalAuditMessageNotificationCounts.mockResolvedValue({
      pendingCount: 3,
      receivedCount: 5,
    });
    const { result, rerender } = renderHook(
      ({ analysisSequence }) => useInternalAuditMessagePendingCount(analysisSequence),
      { initialProps: { analysisSequence: "9885" } },
    );

    await waitFor(() => expect(result.current.pendingCount).toBe(3));
    expect(result.current.receivedCount).toBe(5);
    expect(getInternalAuditMessageNotificationCounts).toHaveBeenCalledWith("9885");

    getInternalAuditMessageNotificationCounts.mockResolvedValueOnce({
      pendingCount: 1,
      receivedCount: 2,
    });
    rerender({ analysisSequence: "9886" });
    await waitFor(() => expect(result.current.pendingCount).toBe(1));
    expect(result.current.receivedCount).toBe(2);
    expect(getInternalAuditMessageNotificationCounts).toHaveBeenLastCalledWith("9886");
  });

  it("mantém o contador zerado quando a consulta falha", async () => {
    getInternalAuditMessageNotificationCounts.mockRejectedValue(new Error("Falha de conexão"));
    const { result } = renderHook(() => useInternalAuditMessagePendingCount("9885"));

    await waitFor(() =>
      expect(getInternalAuditMessageNotificationCounts).toHaveBeenCalledWith("9885"),
    );
    expect(result.current.pendingCount).toBe(0);
    expect(result.current.receivedCount).toBe(0);
  });
});
