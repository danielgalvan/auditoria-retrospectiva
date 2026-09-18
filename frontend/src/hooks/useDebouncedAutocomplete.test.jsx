import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useDebouncedAutocomplete } from "./useDebouncedAutocomplete";

describe("useDebouncedAutocomplete", () => {
  afterEach(() => vi.useRealTimers());

  it("não pesquisa antes do mínimo de caracteres", () => {
    const search = vi.fn();
    const { result } = renderHook(() => useDebouncedAutocomplete(search));

    act(() => result.current.search("ab"));

    expect(search).not.toHaveBeenCalled();
    expect(result.current.suggestions).toEqual([]);
    expect(result.current.isSearching).toBe(false);
  });

  it("debounceia a pesquisa e limpa sugestões ao selecionar", async () => {
    vi.useFakeTimers();
    const search = vi.fn().mockResolvedValue([{ id: 1, name: "Ana" }]);
    const { result } = renderHook(() => useDebouncedAutocomplete(search));

    act(() => result.current.search("Ana"));
    expect(result.current.isSearching).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(search).toHaveBeenCalledWith("Ana");
    expect(result.current.suggestions).toEqual([{ id: 1, name: "Ana" }]);

    act(() => result.current.clear());
    expect(result.current.suggestions).toEqual([]);
    expect(result.current.isSearching).toBe(false);
  });
});
