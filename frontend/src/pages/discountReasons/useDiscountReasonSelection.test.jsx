import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDiscountReasonSelection } from "./useDiscountReasonSelection";

afterEach(() => cleanup());
const catalog = [{ sequence: 10 }, { sequence: 20 }];

describe("useDiscountReasonSelection", () => {
  it("seleciona/desmarca os visíveis sem perder uma seleção ocultada pelo filtro", () => {
    const { result, rerender } = renderHook(
      ({ visible }) => useDiscountReasonSelection(visible, vi.fn()),
      { initialProps: { visible: catalog } },
    );
    act(() => result.current.toggleReason(10));
    expect(result.current.someVisibleSelected).toBe(true);
    expect(result.current.allVisibleSelected).toBe(false);
    rerender({ visible: [catalog[1]] });
    act(() => result.current.toggleVisible(true));
    expect(result.current.selectedSequences).toEqual([10, 20]);
    act(() => result.current.toggleVisible(false));
    expect(result.current.selectedSequences).toEqual([10]);
    rerender({ visible: [] });
    expect(result.current.allVisibleSelected).toBe(false);
    expect(result.current.someVisibleSelected).toBe(false);
  });

  it("envia apenas os campos escolhidos e limpa a seleção após sucesso", async () => {
    const onBulkChange = vi.fn().mockResolvedValue(true);
    const { result } = renderHook(() => useDiscountReasonSelection(catalog, onBulkChange));
    act(() => {
      result.current.toggleVisible(true);
      result.current.setBulkActive("inactive");
      result.current.setBulkRequiresOpinion("optional");
    });
    await act(async () => result.current.applyBulkChanges());
    expect(onBulkChange).toHaveBeenCalledWith([10, 20], { active: false, requires_opinion: false });
    expect(result.current.selectedSequences).toEqual([]);
    expect(result.current.bulkActive).toBe("");
    expect(result.current.bulkRequiresOpinion).toBe("");
  });

  it("mantém as opções para tentar novamente após falha e ignora aplicação sem campos", async () => {
    const onBulkChange = vi.fn().mockResolvedValue(false);
    const { result } = renderHook(() => useDiscountReasonSelection(catalog, onBulkChange));
    await act(async () => result.current.applyBulkChanges());
    act(() => result.current.toggleReason(20));
    await act(async () => result.current.applyBulkChanges());
    expect(onBulkChange).not.toHaveBeenCalled();
    act(() => result.current.setBulkRequiresOpinion("required"));
    await act(async () => result.current.applyBulkChanges());
    expect(onBulkChange).toHaveBeenCalledWith([20], { requires_opinion: true });
    expect(result.current.selectedSequences).toEqual([20]);
    expect(result.current.bulkRequiresOpinion).toBe("required");
    onBulkChange.mockResolvedValue(true);
    await act(async () => result.current.applyBulkChanges());
    await waitFor(() => expect(result.current.selectedSequences).toEqual([]));
  });
});
