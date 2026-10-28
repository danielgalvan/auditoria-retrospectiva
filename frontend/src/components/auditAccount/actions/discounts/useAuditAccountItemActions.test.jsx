import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useAuditAccountItemActions } from "./useAuditAccountItemActions";

const mocks = vi.hoisted(() => ({
  glossBillingItemsSequentially: vi.fn(),
  releasePendingBillingItemsSequentially: vi.fn(),
  releaseBillingItemsSequentially: vi.fn(),
  glossAuditBillingItem: vi.fn(),
  releaseAuditBillingItem: vi.fn(),
  revertAuditBillingItemParticipantGlosa: vi.fn(),
}));

vi.mock("./bulk/billingItemBatchActions", () => ({
  glossBillingItemsSequentially: mocks.glossBillingItemsSequentially,
  releasePendingBillingItemsSequentially: mocks.releasePendingBillingItemsSequentially,
  releaseBillingItemsSequentially: mocks.releaseBillingItemsSequentially,
}));
vi.mock("../../../../services/audit/items/billingItemsService", () => ({
  glossAuditBillingItem: mocks.glossAuditBillingItem,
  releaseAuditBillingItem: mocks.releaseAuditBillingItem,
  revertAuditBillingItemParticipantGlosa: mocks.revertAuditBillingItemParticipantGlosa,
}));

const selectedItem = {
  id: "item-1",
  accountNumber: 5546,
  materialAccountId: 36975,
  billedQuantity: 4,
};

function makeProps(overrides = {}) {
  return {
    auditNumber: 3702,
    billingBatchJobs: [],
    billingGeneralItems: [],
    billingTransactionId: 865,
    defaultReleaseMotiveId: "2",
    discounts: {
      itemDiscounts: {},
      handleItemDiscount: vi.fn(),
      applyTotalDiscount: vi.fn(),
      revertTotalDiscount: vi.fn(),
      handleItemAction: vi.fn(),
    },
    isReadOnly: false,
    itemChecklist: { toggleItem: vi.fn() },
    refreshAudit: vi.fn(),
    selectedItemsToDiscount: [selectedItem],
    selectedItemsToRevert: [selectedItem],
    selectedDiscountItem: selectedItem,
    setSelectedDiscountItem: vi.fn(),
    unselectBulkItem: vi.fn(),
    unselectBulkItems: vi.fn(),
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  mocks.glossBillingItemsSequentially.mockResolvedValue({ operationId: "op-1" });
  mocks.releasePendingBillingItemsSequentially.mockResolvedValue({ operationId: "op-2" });
  mocks.releaseBillingItemsSequentially.mockResolvedValue({ operationId: "op-3" });
  mocks.glossAuditBillingItem.mockResolvedValue({});
  mocks.releaseAuditBillingItem.mockResolvedValue({});
  mocks.revertAuditBillingItemParticipantGlosa.mockResolvedValue({});
});

describe("useAuditAccountItemActions", () => {
  it("envia os itens selecionados ao lote e limpa a seleção após aceitar", async () => {
    const props = makeProps();
    const { result } = renderHook(() => useAuditAccountItemActions(props));

    await act(async () => {
      await result.current.handleBulkItemDiscount({
        reason: 18,
        tissReasonSequence: 1707,
        notes: "Revisado",
      });
    });

    expect(mocks.glossBillingItemsSequentially).toHaveBeenCalledWith(
      expect.objectContaining({
        auditNumber: 3702,
        transactionId: 865,
        items: [selectedItem],
        details: { reason: 18, tissReasonSequence: 1707, notes: "Revisado" },
      }),
    );
    expect(props.unselectBulkItems).toHaveBeenCalledWith([selectedItem]);
    expect(result.current.isSavingItemGlosa).toBe(false);
  });

  it("valida TISS, transação e somente leitura antes de iniciar lotes", () => {
    const { result, rerender } = renderHook((props) => useAuditAccountItemActions(props), {
      initialProps: makeProps(),
    });

    expect(() => result.current.handleBulkItemDiscount({ reason: 18 })).toThrow(/motivo TISS/i);
    rerender(makeProps({ billingTransactionId: null }));
    expect(() => result.current.handleBulkItemRelease({ reason: 18 })).toThrow(
      /atualize os itens/i,
    );
    rerender(makeProps({ isReadOnly: true }));
    expect(result.current.handleBulkItemDiscount({ tissReasonSequence: 1707 })).toBeUndefined();
    expect(mocks.glossBillingItemsSequentially).not.toHaveBeenCalled();
  });

  it("aplica a decisão individual no estado local depois da resposta do Tasy", async () => {
    const props = makeProps();
    const { result } = renderHook(() => useAuditAccountItemActions(props));

    await act(async () => {
      await result.current.handleItemDiscount({
        motiveType: "N",
        motiveId: 18,
        discountedQuantity: 2,
        releasedQuantity: 2,
        notes: "Conferido",
      });
    });

    expect(mocks.glossAuditBillingItem).toHaveBeenCalledWith(
      3702,
      865,
      selectedItem,
      expect.objectContaining({ discountedQuantity: 2 }),
    );
    expect(props.discounts.handleItemDiscount).toHaveBeenCalledWith(
      expect.objectContaining({ discountedQuantity: 2 }),
    );
    expect(props.unselectBulkItem).toHaveBeenCalledWith(selectedItem);
    expect(props.refreshAudit).toHaveBeenCalledOnce();
  });

  it("glosa em lote somente quantidades pendentes e normaliza participante para uma unidade", async () => {
    const openItem = { ...selectedItem, discountedItemQuantity: 2 };
    const completedItem = { ...selectedItem, id: "done", discountedItemQuantity: 4 };
    const participant = {
      ...selectedItem,
      id: "participant",
      materialAccountId: null,
      procedureAccountId: 88,
      procedureParticipantId: 901,
      isHonorariaParticipant: true,
      billedQuantity: 5,
      discountedItemQuantity: 0,
    };
    const props = makeProps({ billingGeneralItems: [openItem, completedItem, participant] });
    const { result } = renderHook(() => useAuditAccountItemActions(props));

    await act(async () => {
      await result.current.handleTotalDiscount({ tissReasonSequence: 1707, reason: 18 });
    });

    const [{ items }] = mocks.glossBillingItemsSequentially.mock.calls[0];
    expect(items.map((entry) => entry.id)).toEqual(["item-1", "participant"]);
    expect(items[0].billedQuantity).toBe(4);
    expect(items[1].billedQuantity).toBe(1);
    expect(mocks.glossBillingItemsSequentially.mock.calls[0][0].purpose).toBe("total_gloss");
  });

  it("reverte participante pelo serviço específico e atualiza a conta", async () => {
    const participant = {
      ...selectedItem,
      isHonorariaParticipant: true,
      procedureAccountId: 36975,
      procedureParticipantId: 7652,
      revertDiscount: true,
    };
    const props = makeProps({ selectedDiscountItem: participant });
    const { result } = renderHook(() => useAuditAccountItemActions(props));

    act(() => result.current.handleDiscountItemAction(participant));
    await waitFor(() => expect(mocks.revertAuditBillingItemParticipantGlosa).toHaveBeenCalled());

    expect(mocks.revertAuditBillingItemParticipantGlosa).toHaveBeenCalledWith(
      3702,
      865,
      participant,
      2,
    );
    expect(props.unselectBulkItem).toHaveBeenCalledWith(participant);
    expect(props.refreshAudit).toHaveBeenCalled();
  });

  it("aplica o resultado de cada lote concluído uma única vez", async () => {
    const job = {
      operationId: "op-total",
      auditNumber: 3702,
      status: "completed",
      failureCount: 0,
      purpose: "total_gloss",
      displayDetails: { reason: 18 },
    };
    const props = makeProps({ billingBatchJobs: [job] });
    const { rerender } = renderHook((nextProps) => useAuditAccountItemActions(nextProps), {
      initialProps: props,
    });

    await waitFor(() => expect(props.discounts.applyTotalDiscount).toHaveBeenCalledTimes(1));
    rerender({ ...props, billingBatchJobs: [{ ...job }] });
    expect(props.discounts.applyTotalDiscount).toHaveBeenCalledTimes(1);
    expect(props.refreshAudit).toHaveBeenCalledTimes(1);
  });
});
