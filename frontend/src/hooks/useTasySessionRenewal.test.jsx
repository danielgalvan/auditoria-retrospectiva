import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renewTasySession } from "../services/auth/authService";
import { useTasySessionRenewal } from "./useTasySessionRenewal";

vi.mock("../services/auth/authService", () => ({
  renewTasySession: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("useTasySessionRenewal", () => {
  it("renova a sessão e executa novamente a ação solicitada", async () => {
    renewTasySession.mockResolvedValueOnce({});
    const retry = vi.fn();
    const { result } = renderHook(() => useTasySessionRenewal(retry));

    await act(() => result.current.renewTasyAndRetry());

    expect(renewTasySession).toHaveBeenCalledOnce();
    expect(retry).toHaveBeenCalledOnce();
    expect(result.current.isSessionRenewing).toBe(false);
    expect(result.current.sessionRenewalError).toBe("");
  });

  it("exibe a mensagem de falha e não repete a ação", async () => {
    renewTasySession.mockRejectedValueOnce(new Error("Sessão indisponível"));
    const retry = vi.fn();
    const { result } = renderHook(() => useTasySessionRenewal(retry));

    await act(() => result.current.renewTasyAndRetry());

    expect(result.current.sessionRenewalError).toBe("Sessão indisponível");
    expect(result.current.isSessionRenewing).toBe(false);
    expect(retry).not.toHaveBeenCalled();
  });

  it("usa uma mensagem padrão quando a falha não informa detalhes", async () => {
    renewTasySession.mockRejectedValueOnce({});
    const { result } = renderHook(() => useTasySessionRenewal());

    await act(() => result.current.renewTasyAndRetry());

    expect(result.current.sessionRenewalError).toBe("Não foi possível renovar a sessão Tasy.");
  });
});
