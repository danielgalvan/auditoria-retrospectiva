import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useBulkBillingItemSelection } from "./useBulkBillingItemSelection";

describe("useBulkBillingItemSelection", () => {
  it("mantém a seleção entre abas e separa os itens glosáveis dos reversíveis", () => {
    const { result } = renderHook(() => useBulkBillingItemSelection("audit-1"));
    const unglossed = {
      id: "item-1",
      accountNumber: 100,
      billedQuantity: 2,
      discountedItemQuantity: 0,
      finalQuantity: 2,
    };
    const partiallyGlossed = {
      id: "item-2",
      accountNumber: 101,
      billedQuantity: 2,
      discountedItemQuantity: 1,
      finalQuantity: 1,
      auditedValue: -10,
    };
    const fullyGlossed = {
      id: "item-3",
      accountNumber: 102,
      billedQuantity: 2,
      discountedItemQuantity: 2,
      finalQuantity: 0,
    };

    act(() => {
      result.current.toggleItem(unglossed, 100);
      result.current.toggleItem(partiallyGlossed, 101);
      result.current.toggleItem(fullyGlossed, 102);
    });

    expect(Object.keys(result.current.selectedItems)).toHaveLength(3);
    expect(result.current.itemsToDiscount.map(({ id }) => id)).toEqual(["item-1", "item-2"]);
    expect(result.current.itemsToRevert.map(({ id }) => id)).toEqual(["item-2", "item-3"]);
  });

  it("remove um item da seleção e limpa o conjunto da auditoria atual", () => {
    const { result } = renderHook(() => useBulkBillingItemSelection("audit-1"));
    const item = { id: "item-1", accountNumber: 100, billedQuantity: 1 };

    act(() => result.current.toggleItem(item, 100));
    act(() => result.current.unselectItem(item));
    expect(result.current.selectedItems).toEqual({});

    act(() => result.current.toggleItem(item, 100));
    act(() => result.current.clearSelection());
    expect(result.current.selectedItems).toEqual({});
  });

  it("não leva a seleção de uma auditoria para outra", () => {
    const { result, rerender } = renderHook(
      ({ auditNumber }) => useBulkBillingItemSelection(auditNumber),
      {
        initialProps: { auditNumber: "audit-1" },
      },
    );
    const item = { id: "item-1", accountNumber: 100, billedQuantity: 1 };

    act(() => result.current.toggleItem(item, 100));
    rerender({ auditNumber: "audit-2" });

    expect(result.current.selectedItems).toEqual({});
    expect(result.current.itemsToDiscount).toEqual([]);

    act(() => result.current.toggleItem({ ...item, id: "item-2" }, 100));
    expect(Object.keys(result.current.selectedItems)).toEqual(["100:item-2"]);
  });
});
