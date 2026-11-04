import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import useAdvanceAuditGuides from "./useAdvanceAuditGuides";

const mocks = vi.hoisted(() => ({
  getAdvanceAuditGuides: vi.fn(),
  saveAdvanceAuditItemDecision: vi.fn(),
  setAdvanceAuditOccurrenceStatus: vi.fn(),
  undoAdvanceAuditItemDecision: vi.fn(),
}));

vi.mock("../../../services/audit/context/auditAuthorizationsService", () => ({
  getAdvanceAuditGuides: mocks.getAdvanceAuditGuides,
  saveAdvanceAuditItemDecision: mocks.saveAdvanceAuditItemDecision,
  setAdvanceAuditOccurrenceStatus: mocks.setAdvanceAuditOccurrenceStatus,
  undoAdvanceAuditItemDecision: mocks.undoAdvanceAuditItemDecision,
}));

const item = { id: "material-45", guideSequence: "291", sourceType: "M" };
const guideData = {
  guides: [{ sequence: 291, status: "2", authorizedAt: null }],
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
    expect(result.current.data).toEqual({ guides: [], items: [], occurrences: [] });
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
    expect(result.current.data).toEqual({ guides: [], items: [], occurrences: [] });
    await act(async () => {
      expect(await result.current.itemActions.onOpenDecision(item)).toBeNull();
      await result.current.itemActions.onSaveDecision(item, {});
      await result.current.itemActions.onUndoDecision(item);
      await result.current.itemActions.onToggleOccurrence(item, { type: "G", id: 1602 }, true);
    });
    expect(mocks.getAdvanceAuditGuides).not.toHaveBeenCalled();
    expect(mocks.saveAdvanceAuditItemDecision).not.toHaveBeenCalled();
    expect(mocks.undoAdvanceAuditItemDecision).not.toHaveBeenCalled();
    expect(mocks.setAdvanceAuditOccurrenceStatus).not.toHaveBeenCalled();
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
    expect(result.current.itemActions.actionError).toMatch(/já foi autorizada/i);
  });

  it("salva, desfaz e atualiza ocorrência; bloqueia mutações em modo somente leitura", async () => {
    mocks.getAdvanceAuditGuides.mockResolvedValue(guideData);
    mocks.saveAdvanceAuditItemDecision.mockResolvedValue({ success: true });
    mocks.undoAdvanceAuditItemDecision.mockResolvedValue({ success: true });
    mocks.setAdvanceAuditOccurrenceStatus.mockResolvedValue({ success: true });

    const { result, rerender } = renderHook(
      ({ readOnly }) =>
        useAdvanceAuditGuides({ auditNumber: 3702, transactionId: 865, isReadOnly: readOnly }),
      { initialProps: { readOnly: false } },
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.itemActions.onSaveDecision(item, { status: "G" });
      await result.current.itemActions.onUndoDecision(item);
      await result.current.itemActions.onToggleOccurrence(item, { type: "G", id: 1602 }, false);
    });
    expect(mocks.saveAdvanceAuditItemDecision).toHaveBeenCalledWith(3702, 865, item, {
      status: "G",
    });
    expect(mocks.undoAdvanceAuditItemDecision).toHaveBeenCalledWith(3702, 865, item);
    expect(mocks.setAdvanceAuditOccurrenceStatus).toHaveBeenCalledWith(
      3702,
      865,
      item,
      { type: "G", id: 1602 },
      false,
    );

    rerender({ readOnly: true });
    await act(async () => {
      await result.current.itemActions.onSaveDecision(item, {});
      await result.current.itemActions.onUndoDecision(item);
      await result.current.itemActions.onToggleOccurrence(item, { type: "G", id: 1602 }, true);
    });
    expect(mocks.saveAdvanceAuditItemDecision).toHaveBeenCalledTimes(1);
    expect(mocks.undoAdvanceAuditItemDecision).toHaveBeenCalledTimes(1);
    expect(mocks.setAdvanceAuditOccurrenceStatus).toHaveBeenCalledTimes(1);
  });
});
