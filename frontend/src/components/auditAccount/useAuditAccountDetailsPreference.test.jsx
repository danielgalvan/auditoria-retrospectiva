import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getAuditTablePreference,
  saveAuditTablePreference,
} from "../../services/auditTablePreferencesService";
import { useAuditAccountDetailsPreference } from "./useAuditAccountDetailsPreference";

vi.mock("../../services/auditTablePreferencesService", () => ({
  getAuditTablePreference: vi.fn(),
  saveAuditTablePreference: vi.fn(),
}));

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.resetAllMocks();
  getAuditTablePreference.mockResolvedValue({ found: false });
  saveAuditTablePreference.mockResolvedValue({ saved: true });
});
afterEach(() => {
  cleanup();
  globalThis.applicationState.clear();
});

describe("useAuditAccountDetailsPreference", () => {
  it("não envia uma gravação enfileirada para outro usuário após novo login", async () => {
    globalThis.applicationState.set("username", "usuario-anterior");
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const pending = deferred();
    saveAuditTablePreference.mockReturnValueOnce(pending.promise);
    const { result, unmount } = renderHook(useAuditAccountDetailsPreference);
    await act(async () => {});
    act(() => {
      result.current.toggleDetails();
      result.current.toggleDetails();
    });
    await waitFor(() => expect(saveAuditTablePreference).toHaveBeenCalledTimes(1));
    unmount();
    globalThis.applicationState.set("username", "usuario-atual");
    await act(async () => pending.resolve({ saved: true }));
    expect(saveAuditTablePreference).toHaveBeenCalledTimes(1);
    const current = renderHook(useAuditAccountDetailsPreference);
    await act(async () => {});
    act(() => current.result.current.toggleDetails());
    await waitFor(() => expect(saveAuditTablePreference).toHaveBeenCalledTimes(2));
  });
  it.each([false, true])("restaura a preferência %s do servidor", async (expanded) => {
    getAuditTablePreference.mockResolvedValue({ found: true, preference: { expanded } });
    const { result } = renderHook(useAuditAccountDetailsPreference);
    await waitFor(() => expect(result.current.isDetailsExpanded).toBe(expanded));
    expect(getAuditTablePreference).toHaveBeenCalledWith("layout", "user", "account_details");
    expect(saveAuditTablePreference).not.toHaveBeenCalled();
  });

  it("abre recolhido sem preferência e não usa armazenamento local", async () => {
    const storage = vi.spyOn(Storage.prototype, "setItem");
    const { result } = renderHook(useAuditAccountDetailsPreference);
    await act(async () => {});
    expect(result.current.isDetailsExpanded).toBe(false);
    act(() => result.current.toggleDetails());
    await waitFor(() =>
      expect(saveAuditTablePreference).toHaveBeenCalledWith(
        "layout",
        "user",
        { expanded: true },
        "account_details",
      ),
    );
    expect(storage).not.toHaveBeenCalled();
    storage.mockRestore();
  });

  it("preserva a escolha feita antes da resposta de carregamento", async () => {
    const load = deferred();
    getAuditTablePreference.mockReturnValue(load.promise);
    const { result } = renderHook(useAuditAccountDetailsPreference);
    act(() => result.current.toggleDetails());
    await act(async () => load.resolve({ found: true, preference: { expanded: false } }));
    expect(result.current.isDetailsExpanded).toBe(true);
  });

  it("grava ações rápidas em ordem e recupera a fila após falha", async () => {
    const save = deferred();
    saveAuditTablePreference.mockReturnValueOnce(save.promise);
    const { result } = renderHook(useAuditAccountDetailsPreference);
    await act(async () => {});
    act(() => {
      result.current.toggleDetails();
      result.current.toggleDetails();
    });
    await waitFor(() => expect(saveAuditTablePreference).toHaveBeenCalledTimes(1));
    await act(async () => save.reject(new Error("falha antiga")));
    await waitFor(() => expect(saveAuditTablePreference).toHaveBeenCalledTimes(2));
    expect(saveAuditTablePreference.mock.calls.map((call) => call[2])).toEqual([
      { expanded: true },
      { expanded: false },
    ]);
    expect(result.current.isDetailsExpanded).toBe(false);
    expect(result.current.preferenceError).toBe("");
  });

  it("informa falhas de carga e de gravação sem perder a escolha", async () => {
    getAuditTablePreference.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(useAuditAccountDetailsPreference);
    await waitFor(() => expect(result.current.preferenceError).toMatch(/servidor/));
    saveAuditTablePreference.mockRejectedValueOnce(new Error("offline"));
    act(() => result.current.toggleDetails());
    await waitFor(() => expect(result.current.preferenceError).toMatch(/servidor/));
    expect(result.current.isDetailsExpanded).toBe(true);
    act(() => result.current.toggleDetails());
    await waitFor(() => expect(result.current.preferenceError).toBe(""));
  });

  it("carrega novamente ao montar uma nova sessão e ignora resposta da anterior", async () => {
    const oldLoad = deferred();
    getAuditTablePreference.mockReturnValueOnce(oldLoad.promise);
    const old = renderHook(useAuditAccountDetailsPreference);
    old.unmount();
    getAuditTablePreference.mockResolvedValue({ found: true, preference: { expanded: true } });
    const current = renderHook(useAuditAccountDetailsPreference);
    await waitFor(() => expect(current.result.current.isDetailsExpanded).toBe(true));
    await act(async () => oldLoad.resolve({ found: true, preference: { expanded: false } }));
    expect(current.result.current.isDetailsExpanded).toBe(true);
    expect(getAuditTablePreference).toHaveBeenCalledTimes(2);
  });
});
