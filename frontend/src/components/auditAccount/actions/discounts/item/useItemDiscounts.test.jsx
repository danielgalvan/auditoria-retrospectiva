import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useItemDiscounts } from "./useItemDiscounts";

describe("useItemDiscounts", () => {
  it("glosa a quantidade total de cada item do lote e preserva os históricos", () => {
    const { result } = renderHook(() => useItemDiscounts(false));
    const items = [
      { id: "item-1", unitValue: 25, billedQuantity: 2 },
      { id: "item-2", unitValue: 10, billedQuantity: 3 },
    ];

    act(() =>
      result.current.handleBulkItemDiscount(items, {
        reason: "M01",
        reasonDescription: "Motivo",
        notes: "Justificativa compartilhada",
      }),
    );

    expect(result.current.itemDiscounts).toMatchObject({
      "item-1": { discountedQuantity: 2, reason: "M01", notes: "Justificativa compartilhada" },
      "item-2": { discountedQuantity: 3, reason: "M01", notes: "Justificativa compartilhada" },
    });
    expect(result.current.itemDiscounts["item-1"].history[0]).toMatchObject({
      quantity: 2,
      value: "R$ 50,00",
    });
    expect(result.current.itemDiscounts["item-2"].history[0]).toMatchObject({
      quantity: 3,
      value: "R$ 30,00",
    });
  });

  it("reverte as glosas dos itens selecionados e preserva os históricos", () => {
    const { result } = renderHook(() => useItemDiscounts(false));
    const items = [
      { id: "item-1", unitValue: 25, billedQuantity: 2 },
      { id: "item-2", unitValue: 10, billedQuantity: 3 },
    ];

    act(() =>
      result.current.handleBulkItemDiscount(items, {
        reason: "M01",
        reasonDescription: "Motivo",
        notes: "Justificativa compartilhada",
      }),
    );
    act(() => result.current.handleBulkItemReversal(items));

    expect(result.current.itemDiscounts["item-1"].discountedQuantity).toBe(0);
    expect(result.current.itemDiscounts["item-2"].discountedQuantity).toBe(0);
    expect(result.current.itemDiscounts["item-1"].history).toHaveLength(2);
    expect(result.current.itemDiscounts["item-2"].history[1]).toMatchObject({
      action: "Glosa revertida",
      quantity: 0,
      value: "R$ 0,00",
      reasonDescription: "Motivo",
      notes: "Justificativa compartilhada",
    });
  });

  it("ignora lotes vazios e itens sem identificador ou quantidade", () => {
    const { result } = renderHook(() => useItemDiscounts(false));

    act(() => {
      result.current.handleBulkItemDiscount([], {});
      result.current.handleBulkItemDiscount(
        [{ billedQuantity: 2 }, { id: "item-zero", billedQuantity: 0 }],
        { reasonDescription: "Motivo" },
      );
      result.current.handleBulkItemReversal([]);
      result.current.handleBulkItemReversal([{ billedQuantity: 2 }]);
    });

    expect(result.current.itemDiscounts).toEqual({});
  });

  it("mantém a glosa até confirmar a liberação e preserva o histórico", () => {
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

    expect(result.current.selectedDiscountItem).toMatchObject({
      id: "item-1",
      revertDiscount: true,
    });
    expect(result.current.itemDiscounts["item-1"].discountedQuantity).toBe(1);

    act(() =>
      result.current.handleItemDiscount({
        discountedQuantity: 0,
        releasedQuantity: 2,
        reason: "M02",
        reasonDescription: "Motivo de liberação",
        motiveType: "S",
        notes: "",
      }),
    );

    expect(result.current.itemDiscounts["item-1"].discountedQuantity).toBe(0);
    expect(result.current.itemDiscounts["item-1"].history).toHaveLength(2);
    expect(result.current.itemDiscounts["item-1"].history[1]).toMatchObject({
      discountedQuantity: 0,
      releasedQuantity: 2,
      reasonDescription: "Motivo de liberação",
      motiveType: "S",
    });
  });

  it("não altera glosas nem total quando a auditoria está somente leitura", () => {
    const { result } = renderHook(() => useItemDiscounts(true));

    act(() => result.current.handleItemAction({ id: "item-1" }));
    act(() =>
      result.current.handleBulkItemDiscount([{ id: "item-1", billedQuantity: 1 }], {
        reasonDescription: "Motivo",
      }),
    );
    act(() => result.current.handleBulkItemReversal([{ id: "item-1" }]));
    act(() => result.current.applyTotalDiscount({ reason: "10" }));
    act(() => result.current.revertTotalDiscount());

    expect(result.current.selectedDiscountItem).toBeNull();
    expect(result.current.isTotalDiscounted).toBe(false);
    expect(result.current.totalDiscountDetails).toBeNull();
    expect(result.current.itemDiscounts).toEqual({});
  });
});
