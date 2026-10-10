import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useItemDiscounts } from "./useItemDiscounts";

describe("useItemDiscounts", () => {
  it("registra a glosa e permite revertê-la mantendo o histórico", () => {
    const { result } = renderHook(() => useItemDiscounts(false));
    const item = { id: "item-1", unitValue: 25, billedQuantity: 2 };

    act(() => result.current.handleItemAction(item));
    act(() =>
      result.current.handleItemDiscount({
        discountedQuantity: 1,
        reason: "10",
        reasonDescription: "Motivo",
        notes: "Observação",
      }),
    );

    expect(result.current.itemDiscounts["item-1"]).toMatchObject({
      discountedQuantity: 1,
      reasonDescription: "Motivo",
    });
    expect(result.current.itemDiscounts["item-1"].history).toHaveLength(1);

    act(() => result.current.handleItemAction({ ...item, revertDiscount: true }));

    expect(result.current.itemDiscounts["item-1"].discountedQuantity).toBe(0);
    expect(result.current.itemDiscounts["item-1"].history).toHaveLength(2);
  });

  it("não altera glosas nem total quando a auditoria está somente leitura", () => {
    const { result } = renderHook(() => useItemDiscounts(true));

    act(() => result.current.handleItemAction({ id: "item-1" }));
    act(() => result.current.applyTotalDiscount({ reason: "10" }));

    expect(result.current.selectedDiscountItem).toBeNull();
    expect(result.current.isTotalDiscounted).toBe(false);
  });
});
