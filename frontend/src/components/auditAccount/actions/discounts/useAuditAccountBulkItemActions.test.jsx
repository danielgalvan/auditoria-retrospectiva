import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import useAuditAccountBulkItemActions from "./useAuditAccountBulkItemActions";

const mocks = vi.hoisted(() => ({
  glossBillingItemsSequentially: vi.fn(),
  releasePendingBillingItemsSequentially: vi.fn(),
  releaseBillingItemsSequentially: vi.fn(),
}));

vi.mock("./bulk/billingItemBatchActions", () => mocks);

function makeProps(overrides = {}) {
  return {
    auditNumber: 3702,
    billingTransactionId: 865,
    billingGeneralItems: [],
    defaultReleaseMotiveId: "2",
    discounts: { itemDiscounts: {} },
    isReadOnly: false,
    selectedItemsToDiscount: [{ id: "item-1", billedQuantity: 3 }],
    selectedItemsToRevert: [{ id: "item-2", billedQuantity: 2 }],
    unselectBulkItems: vi.fn(),
    operationInFlightRef: { current: false },
    setIsSavingItemGlosa: vi.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  mocks.glossBillingItemsSequentially.mockResolvedValue({ operationId: "gloss-1" });
  mocks.releasePendingBillingItemsSequentially.mockResolvedValue({ operationId: "release-1" });
  mocks.releaseBillingItemsSequentially.mockResolvedValue({ operationId: "undo-1" });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("useAuditAccountBulkItemActions", () => {
  it("runs a bulk discount exclusively and clears selection only after success", async () => {
    let resolveBatch;
    mocks.glossBillingItemsSequentially.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveBatch = resolve;
        }),
    );
    const props = makeProps();
    const { result } = renderHook(() => useAuditAccountBulkItemActions(props));
    const onProgress = vi.fn();
    let operation;

    act(() => {
      operation = result.current.handleBulkItemDiscount(
        { tissReasonSequence: "1707", notes: "Revisado" },
        onProgress,
      );
    });
    expect(props.operationInFlightRef.current).toBe(true);
    expect(props.setIsSavingItemGlosa).toHaveBeenCalledWith(true);
    expect(mocks.glossBillingItemsSequentially).toHaveBeenCalledWith({
      auditNumber: 3702,
      transactionId: 865,
      items: props.selectedItemsToDiscount,
      details: { tissReasonSequence: "1707", notes: "Revisado" },
      onProgress,
    });
    expect(() => result.current.handleBulkItemRelease({})).toThrow(/decisão de item/);

    await act(async () => resolveBatch({ operationId: "gloss-1" }));
    await operation;
    expect(props.unselectBulkItems).toHaveBeenCalledWith(props.selectedItemsToDiscount);
    expect(props.operationInFlightRef.current).toBe(false);
    expect(props.setIsSavingItemGlosa).toHaveBeenLastCalledWith(false);
  });

  it("skips readonly or empty selections and validates bulk discount prerequisites", () => {
    const props = makeProps({ isReadOnly: true });
    const { result, rerender } = renderHook(
      (nextProps) => useAuditAccountBulkItemActions(nextProps),
      {
        initialProps: props,
      },
    );
    expect(result.current.handleBulkItemDiscount({ tissReasonSequence: 1707 })).toBeUndefined();

    rerender(makeProps({ selectedItemsToDiscount: [] }));
    expect(result.current.handleBulkItemRelease({})).toBeUndefined();

    rerender(makeProps());
    expect(() => result.current.handleBulkItemDiscount({})).toThrow(/motivo TISS/i);
    rerender(makeProps({ billingTransactionId: null }));
    expect(() => result.current.handleBulkItemDiscount({ tissReasonSequence: 1707 })).toThrow(
      /atualize os itens da conta/i,
    );
    expect(mocks.glossBillingItemsSequentially).not.toHaveBeenCalled();
  });

  it("validates reversal motive and sends selected items with a numeric motive", async () => {
    const props = makeProps({ defaultReleaseMotiveId: "0" });
    const { result, rerender } = renderHook(
      (nextProps) => useAuditAccountBulkItemActions(nextProps),
      {
        initialProps: props,
      },
    );
    expect(() => result.current.handleBulkItemReversal()).toThrow(/Configure o motivo padrão/);

    rerender(makeProps());
    await act(async () => result.current.handleBulkItemReversal());
    expect(mocks.releaseBillingItemsSequentially).toHaveBeenCalledWith({
      auditNumber: 3702,
      transactionId: 865,
      motiveId: 2,
      items: [{ id: "item-2", billedQuantity: 2 }],
      onProgress: undefined,
    });
  });

  it("releases selected pending items after validating transaction state", async () => {
    const props = makeProps();
    const { result, rerender } = renderHook(
      (nextProps) => useAuditAccountBulkItemActions(nextProps),
      {
        initialProps: props,
      },
    );
    const details = { reason: 18, notes: "Autorizado" };
    await act(async () => result.current.handleBulkItemRelease(details));
    expect(mocks.releasePendingBillingItemsSequentially).toHaveBeenCalledWith({
      auditNumber: 3702,
      transactionId: 865,
      items: props.selectedItemsToDiscount,
      details,
      onProgress: undefined,
    });

    rerender(makeProps({ billingTransactionId: null }));
    expect(() => result.current.handleBulkItemRelease(details)).toThrow(/atualize os itens/i);
  });

  it("glosses only eligible pending items when applying a total discount", async () => {
    const props = makeProps({
      billingGeneralItems: [
        { id: 1, materialAccountId: 31, billedQuantity: 4, discountedItemQuantity: 2 },
        { id: 2, procedureAccountId: 32, billedQuantity: 1, discountedItemQuantity: 1 },
        { id: 3, billedQuantity: 5, discountedItemQuantity: 0 },
      ],
    });
    const { result } = renderHook(() => useAuditAccountBulkItemActions(props));
    const details = { reason: 18, tissReasonSequence: 1707 };
    await act(async () => result.current.handleTotalDiscount(details));

    const [{ items, purpose }] = mocks.glossBillingItemsSequentially.mock.calls[0];
    expect(items.map(({ id }) => id)).toEqual([1]);
    expect(purpose).toBe("total_gloss");
    expect(() => result.current.handleTotalDiscount({ reason: 18 })).toThrow(/motivo TISS/i);
  });

  it("rejects total decisions that cannot run and reverses only existing discounts", async () => {
    const props = makeProps({
      billingGeneralItems: [
        { id: 1, materialAccountId: 31, billedQuantity: 3, discountedItemQuantity: 2 },
      ],
    });
    const { result, rerender } = renderHook(
      (nextProps) => useAuditAccountBulkItemActions(nextProps),
      {
        initialProps: props,
      },
    );

    await act(async () => result.current.handleTotalDiscountReversal());
    expect(mocks.releaseBillingItemsSequentially).toHaveBeenCalledWith(
      expect.objectContaining({
        motiveId: 2,
        purpose: "total_undo_gloss",
        items: [expect.objectContaining({ id: 1 })],
      }),
    );

    rerender(makeProps({ billingTransactionId: null }));
    expect(() => result.current.handleTotalDiscount({ tissReasonSequence: 1707 })).toThrow(
      /não foi possível iniciar a glosa total/i,
    );
    expect(() => result.current.handleTotalDiscountReversal()).toThrow(
      /não foi possível iniciar a reversão/i,
    );

    rerender(makeProps({ defaultReleaseMotiveId: null }));
    expect(() => result.current.handleTotalDiscountReversal()).toThrow(/Configure o motivo padrão/);

    rerender(makeProps({ billingGeneralItems: [] }));
    expect(() => result.current.handleTotalDiscountReversal()).toThrow(/Não há itens glosados/);
    expect(() => result.current.handleTotalDiscount({ tissReasonSequence: 1707 })).toThrow(
      /Não há itens pendentes/i,
    );
  });

  it("resets the in-flight state after a batch failure without clearing selection", async () => {
    mocks.glossBillingItemsSequentially.mockRejectedValue(new Error("Falha no lote"));
    const props = makeProps();
    const { result } = renderHook(() => useAuditAccountBulkItemActions(props));

    await expect(
      act(async () => result.current.handleBulkItemDiscount({ tissReasonSequence: 1707 })),
    ).rejects.toThrow("Falha no lote");
    expect(props.operationInFlightRef.current).toBe(false);
    expect(props.setIsSavingItemGlosa).toHaveBeenLastCalledWith(false);
    expect(props.unselectBulkItems).not.toHaveBeenCalled();
  });
});
