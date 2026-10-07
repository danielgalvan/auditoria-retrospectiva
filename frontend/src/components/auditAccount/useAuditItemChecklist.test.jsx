import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getBillingItemCheckReference, useAuditItemChecklist } from "./useAuditItemChecklist";

const mocks = vi.hoisted(() => ({
  getAuditBillingItemChecks: vi.fn(),
  updateAllAuditBillingItemChecks: vi.fn(),
  updateAuditBillingItemCheck: vi.fn(),
}));

vi.mock("../../services/billingItemsService", () => ({
  getAuditBillingItemChecks: mocks.getAuditBillingItemChecks,
  updateAllAuditBillingItemChecks: mocks.updateAllAuditBillingItemChecks,
  updateAuditBillingItemCheck: mocks.updateAuditBillingItemCheck,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("useAuditItemChecklist", () => {
  it("resolve a referência de procedimento e material e ignora participante", () => {
    expect(getBillingItemCheckReference({ procedureAccountId: 42 })).toEqual({
      itemType: "P",
      sourceId: "42",
    });
    expect(getBillingItemCheckReference({ materialAccountId: 84 })).toEqual({
      itemType: "M",
      sourceId: "84",
    });
    expect(
      getBillingItemCheckReference({ procedureParticipantId: 7, procedureAccountId: 42 }),
    ).toBeNull();
  });

  it("carrega os itens e atualiza a conferência de um item", async () => {
    mocks.getAuditBillingItemChecks.mockResolvedValue({
      items: [{ itemType: "P", sourceId: "42", checked: false }],
    });
    mocks.updateAuditBillingItemCheck.mockResolvedValue({
      items: [{ itemType: "P", sourceId: "42", checked: true }],
    });
    const { result } = renderHook(() => useAuditItemChecklist(9885, 2077));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.checkedByKey.get("P:42")).toBe(false);
    expect(result.current.checkedCount).toBe(0);

    await act(async () => {
      expect(await result.current.toggleItem({ procedureAccountId: 42 }, true)).toBe(true);
    });

    expect(mocks.updateAuditBillingItemCheck).toHaveBeenCalledWith(
      9885,
      2077,
      { itemType: "P", sourceId: "42" },
      true,
    );
    expect(result.current.checkedByKey.get("P:42")).toBe(true);
    expect(result.current.checkedCount).toBe(1);
    expect(result.current.isComplete).toBe(true);
  });

  it("não consulta nem permite alterações sem uma transação", async () => {
    const { result } = renderHook(() => useAuditItemChecklist(9885, null));

    expect(result.current.hasTransaction).toBe(false);
    expect(result.current.isLoading).toBe(true);
    expect(result.current.isComplete).toBe(false);
    expect(result.current.items).toEqual([]);

    await act(async () => {
      expect(await result.current.toggleItem({ procedureAccountId: 42 }, true)).toBe(false);
      expect(await result.current.toggleItem({}, true)).toBe(false);
      expect(await result.current.setAll(true)).toBe(false);
    });

    expect(mocks.getAuditBillingItemChecks).not.toHaveBeenCalled();
    expect(mocks.updateAuditBillingItemCheck).not.toHaveBeenCalled();
    expect(mocks.updateAllAuditBillingItemChecks).not.toHaveBeenCalled();
  });

  it("atualiza todos os itens e bloqueia ações concorrentes", async () => {
    let resolveUpdate;
    mocks.getAuditBillingItemChecks.mockResolvedValue({
      items: [{ itemType: "P", sourceId: "42", checked: false }],
    });
    mocks.updateAuditBillingItemCheck.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveUpdate = resolve;
        }),
    );
    const { result } = renderHook(() => useAuditItemChecklist(9885, 2077));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let updatePromise;
    act(() => {
      updatePromise = result.current.toggleItem({ procedureAccountId: 42 }, true);
    });
    expect(result.current.isUpdating).toBe(true);

    await act(async () => {
      expect(await result.current.toggleItem({ procedureAccountId: 42 }, false)).toBe(false);
      expect(await result.current.setAll(false)).toBe(false);
    });
    expect(mocks.updateAllAuditBillingItemChecks).not.toHaveBeenCalled();

    await act(async () => {
      resolveUpdate({ items: [{ itemType: "P", sourceId: "42", checked: true }] });
      expect(await updatePromise).toBe(true);
    });
    expect(result.current.isUpdating).toBe(false);

    mocks.updateAllAuditBillingItemChecks.mockResolvedValue({});
    await act(async () => {
      expect(await result.current.setAll(true)).toBe(true);
    });

    expect(mocks.updateAllAuditBillingItemChecks).toHaveBeenCalledWith(9885, 2077, true);
    expect(result.current.items).toEqual([]);
    expect(result.current.checkedCount).toBe(0);
    expect(result.current.isComplete).toBe(true);
  });

  it("mostra falhas de carregamento e de atualização, com mensagens padrão", async () => {
    mocks.getAuditBillingItemChecks.mockRejectedValueOnce(new Error(""));
    const { result } = renderHook(() => useAuditItemChecklist(9885, 2077));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBe("Não foi possível carregar a conferência dos itens.");
    expect(result.current.isComplete).toBe(false);

    mocks.updateAllAuditBillingItemChecks.mockRejectedValueOnce(new Error(""));
    await act(async () => {
      expect(await result.current.setAll(false)).toBe(false);
    });
    expect(result.current.error).toBe("Não foi possível atualizar a conferência dos itens.");
    expect(result.current.isUpdating).toBe(false);

    mocks.updateAuditBillingItemCheck.mockRejectedValueOnce(new Error("falha no item"));
    await act(async () => {
      expect(await result.current.toggleItem({ procedureAccountId: 42 }, true)).toBe(false);
    });
    expect(result.current.error).toBe("falha no item");
    expect(result.current.isUpdating).toBe(false);
  });

  it("ignora o resultado de uma atualização iniciada para outra transação", async () => {
    let rejectUpdate;
    mocks.getAuditBillingItemChecks.mockResolvedValue({ items: [] });
    mocks.updateAuditBillingItemCheck.mockImplementation(
      () =>
        new Promise((resolve, reject) => {
          rejectUpdate = reject;
        }),
    );
    const { result, rerender } = renderHook(
      ({ transactionId }) => useAuditItemChecklist(9885, transactionId),
      { initialProps: { transactionId: 2077 } },
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let updatePromise;
    act(() => {
      updatePromise = result.current.toggleItem({ procedureAccountId: 42 }, true);
    });
    rerender({ transactionId: 2078 });
    await waitFor(() => expect(mocks.getAuditBillingItemChecks).toHaveBeenCalledTimes(2));

    await act(async () => {
      rejectUpdate(new Error("falha antiga"));
      expect(await updatePromise).toBe(false);
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBe("");
    expect(result.current.isUpdating).toBe(false);
  });

  it("não mostra itens antigos enquanto carrega outra transação", async () => {
    let resolveFirstRequest;
    mocks.getAuditBillingItemChecks
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirstRequest = resolve;
          }),
      )
      .mockResolvedValueOnce({
        items: [{ itemType: "M", sourceId: "84", checked: true }],
      });
    const { result, rerender } = renderHook(
      ({ transactionId }) => useAuditItemChecklist(9885, transactionId),
      { initialProps: { transactionId: 2077 } },
    );

    await waitFor(() => expect(mocks.getAuditBillingItemChecks).toHaveBeenCalledTimes(1));
    rerender({ transactionId: 2078 });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.items).toEqual([{ itemType: "M", sourceId: "84", checked: true }]);
    await act(async () => {
      resolveFirstRequest({
        items: [{ itemType: "P", sourceId: "42", checked: false }],
      });
    });
    expect(result.current.items).toEqual([{ itemType: "M", sourceId: "84", checked: true }]);
  });
});
