import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import useAdvanceAuditGuides from "./useAdvanceAuditGuides";

const mocks = vi.hoisted(() => ({
  getAdvanceAuditGuides: vi.fn(),
  saveAdvanceAuditItemDecision: vi.fn(),
  undoAdvanceAuditItemDecision: vi.fn(),
}));

vi.mock("../../../services/audit/context/auditAuthorizationsService", () => ({
  getAdvanceAuditGuides: mocks.getAdvanceAuditGuides,
  saveAdvanceAuditItemDecision: mocks.saveAdvanceAuditItemDecision,
  undoAdvanceAuditItemDecision: mocks.undoAdvanceAuditItemDecision,
}));

const item = { id: "material-45", guideSequence: "291", sourceType: "M" };
const guideData = {
  guides: [{ sequence: 291, status: "1", authorizedAt: null }],
  items: [item],
  occurrences: [],
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("useAdvanceAuditGuides", () => {
  it("carrega os itens e ocorrências da transação atual", async () => {
    mocks.getAdvanceAuditGuides.mockResolvedValue(guideData);

    const { result } = renderHook(() =>
      useAdvanceAuditGuides({ auditNumber: 3702, transactionId: 865, isReadOnly: false }),
    );

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual(guideData);
    expect(mocks.getAdvanceAuditGuides).toHaveBeenCalledWith(3702, 865);
  });

  it("reflete o status atualizado da guia após salvar uma decisão", async () => {
    const updatedGuideData = {
      ...guideData,
      guides: [{ ...guideData.guides[0], status: "1" }],
    };
    mocks.getAdvanceAuditGuides
      .mockResolvedValueOnce(guideData)
      .mockResolvedValueOnce(updatedGuideData);
    mocks.saveAdvanceAuditItemDecision.mockResolvedValue({ success: true });

    const { result } = renderHook(() =>
      useAdvanceAuditGuides({ auditNumber: 3702, transactionId: 865, isReadOnly: false }),
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.itemActions.onSaveDecision(item, { authorizedQuantity: 1 });
    });

    expect(result.current.data.guides[0].status).toBe("1");
    expect(mocks.getAdvanceAuditGuides).toHaveBeenCalledTimes(2);
  });

  it("não consulta quando faltam auditoria ou transação", () => {
    const { result } = renderHook(() =>
      useAdvanceAuditGuides({ auditNumber: 3702, transactionId: null, isReadOnly: false }),
    );

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toEqual({ guides: [], items: [], occurrences: [], glosas: [] });
    expect(mocks.getAdvanceAuditGuides).not.toHaveBeenCalled();
  });

  it("não carrega nem permite alterações fora da aba de auditoria antecipada", async () => {
    const { result } = renderHook(() =>
      useAdvanceAuditGuides({
        auditNumber: 3702,
        transactionId: 865,
        isReadOnly: false,
        enabled: false,
      }),
    );

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toEqual({ guides: [], items: [], occurrences: [], glosas: [] });
    await act(async () => {
      expect(await result.current.itemActions.onOpenDecision(item)).toBeNull();
      await result.current.itemActions.onSaveDecision(item, {});
      await result.current.itemActions.onUndoDecision(item);
    });
    expect(mocks.getAdvanceAuditGuides).not.toHaveBeenCalled();
    expect(mocks.saveAdvanceAuditItemDecision).not.toHaveBeenCalled();
    expect(mocks.undoAdvanceAuditItemDecision).not.toHaveBeenCalled();
  });

  it("abre a decisão usando o item atualizado e bloqueia guia já autorizada", async () => {
    mocks.getAdvanceAuditGuides.mockResolvedValue(guideData);
    const { result } = renderHook(
      ({ readOnly }) =>
        useAdvanceAuditGuides({ auditNumber: 3702, transactionId: 865, isReadOnly: readOnly }),
      { initialProps: { readOnly: false } },
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let currentItem;
    await act(async () => {
      currentItem = await result.current.itemActions.onOpenDecision(item);
    });
    expect(currentItem).toEqual(item);

    const authorizedData = {
      ...guideData,
      guides: [{ sequence: 291, status: "3", authorizedAt: "2026-10-28" }],
    };
    mocks.getAdvanceAuditGuides.mockResolvedValue(authorizedData);

    await act(async () => {
      currentItem = await result.current.itemActions.onOpenDecision(item);
    });
    expect(currentItem).toBeNull();
    expect(result.current.itemActions.actionError).toMatch(/não está mais disponível/i);
  });

  it("salva e desfaz decisões; bloqueia mutações em modo somente leitura", async () => {
    mocks.getAdvanceAuditGuides.mockResolvedValue(guideData);
    mocks.saveAdvanceAuditItemDecision.mockResolvedValue({ success: true });
    mocks.undoAdvanceAuditItemDecision.mockResolvedValue({ success: true });

    const { result, rerender } = renderHook(
      ({ readOnly }) =>
        useAdvanceAuditGuides({ auditNumber: 3702, transactionId: 865, isReadOnly: readOnly }),
      { initialProps: { readOnly: false } },
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.itemActions.onSaveDecision(item, { status: "G" });
      await result.current.itemActions.onUndoDecision(item);
    });
    expect(mocks.saveAdvanceAuditItemDecision).toHaveBeenCalledWith(3702, 865, item, {
      status: "G",
    });
    expect(mocks.undoAdvanceAuditItemDecision).toHaveBeenCalledWith(3702, 865, item);

    rerender({ readOnly: true });
    await act(async () => {
      await result.current.itemActions.onSaveDecision(item, {});
      await result.current.itemActions.onUndoDecision(item);
    });
    expect(mocks.saveAdvanceAuditItemDecision).toHaveBeenCalledTimes(1);
    expect(mocks.undoAdvanceAuditItemDecision).toHaveBeenCalledTimes(1);
  });
});
