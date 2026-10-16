import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  endAuditAccessLog,
  heartbeatAuditAccessLog,
  startAuditAccessLog,
} from "../services/audit/workflow/auditAccessLogService";
import { useAuditAccessLog } from "./useAuditAccessLog";

vi.mock("../services/audit/workflow/auditAccessLogService", () => ({
  endAuditAccessLog: vi.fn(),
  heartbeatAuditAccessLog: vi.fn(),
  startAuditAccessLog: vi.fn(),
}));

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("useAuditAccessLog", () => {
  it("registra entrada, envia heartbeat a cada dez minutos e tenta saída ao desmontar", async () => {
    vi.useFakeTimers();
    startAuditAccessLog.mockResolvedValue({ active: true });
    heartbeatAuditAccessLog.mockResolvedValue({ active: true });
    endAuditAccessLog.mockResolvedValue({ closed: true });
    const { result, unmount } = renderHook(() => useAuditAccessLog(15, "A", 731, true));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(startAuditAccessLog).toHaveBeenCalledWith("15", "A");
    expect(result.current.isActive).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
    });
    expect(heartbeatAuditAccessLog).toHaveBeenCalledWith("15");

    unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(endAuditAccessLog).toHaveBeenCalledWith("15", { keepalive: true });
  });

  it("não abre o log enquanto o tipo de acesso ainda não foi decidido", async () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useAuditAccessLog(15, null, null, false));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.isActive).toBe(false);
    expect(startAuditAccessLog).not.toHaveBeenCalled();
  });

  it("registra a saída quando a página é encerrada", async () => {
    vi.useFakeTimers();
    startAuditAccessLog.mockResolvedValue({ active: true });
    endAuditAccessLog.mockResolvedValue({ closed: true });
    const { unmount } = renderHook(() => useAuditAccessLog(15, "V", null, true));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    act(() => window.dispatchEvent(new Event("pagehide")));

    expect(endAuditAccessLog).toHaveBeenCalledWith("15", { keepalive: true });
    unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(endAuditAccessLog).toHaveBeenCalledOnce();
  });

  it("reabre o mesmo tipo de acesso depois que a presença expirou", async () => {
    vi.useFakeTimers();
    startAuditAccessLog.mockResolvedValue({ active: true });
    heartbeatAuditAccessLog.mockResolvedValue({ active: false, reopened: false });
    const { result } = renderHook(() => useAuditAccessLog(15, "V", null, true));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
    });

    expect(heartbeatAuditAccessLog).toHaveBeenCalledWith("15");
    expect(startAuditAccessLog).toHaveBeenNthCalledWith(1, "15", "V");
    expect(startAuditAccessLog).toHaveBeenNthCalledWith(2, "15", "V");
    expect(result.current.isActive).toBe(true);
  });

  it("bloqueia edição e mostra erro se não conseguir reabrir o acesso expirado", async () => {
    vi.useFakeTimers();
    startAuditAccessLog
      .mockResolvedValueOnce({ active: true })
      .mockRejectedValueOnce(new Error("Falha ao reabrir"));
    heartbeatAuditAccessLog.mockResolvedValue({ active: false, reopened: false });
    const { result } = renderHook(() => useAuditAccessLog(15, "A", null, true));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
    });

    expect(result.current.isActive).toBe(false);
    expect(result.current.error).toBe("Falha ao reabrir");
  });
});
