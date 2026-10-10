import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useCatalogFilterPreferences } from "./useCatalogFilterPreferences";
import {
  getCatalogFilterPreference,
  saveCatalogFilterPreference,
} from "../services/admin/catalogs/catalogFilterPreferencesService";

vi.mock("../services/admin/catalogs/catalogFilterPreferencesService", () => ({
  getCatalogFilterPreference: vi.fn(),
  saveCatalogFilterPreference: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("useCatalogFilterPreferences", () => {
  it("restaura filtros do usuário sem salvá-los novamente durante a carga", async () => {
    const storedFilters = { search: "ACM", status: "inactive" };
    getCatalogFilterPreference.mockResolvedValue({ found: true, filters: storedFilters });
    const { result } = renderHook(() =>
      useCatalogFilterPreferences({
        context: "classifications",
        initialFilters: { search: "", status: "all" },
      }),
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(getCatalogFilterPreference).toHaveBeenCalledWith("classifications", null);
    expect(result.current.filters).toEqual(storedFilters);
    expect(result.current.hasUnsavedChanges).toBe(false);
    expect(saveCatalogFilterPreference).not.toHaveBeenCalled();
  });

  it("usa os filtros iniciais quando ainda não existe preferência", async () => {
    const initialFilters = { search: "", status: "all", role: "all" };
    getCatalogFilterPreference.mockResolvedValue({ found: false, filters: null });
    const { result } = renderHook(() =>
      useCatalogFilterPreferences({ context: "profiles", initialFilters }),
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.filters).toEqual(initialFilters);
    expect(result.current.hasUnsavedChanges).toBe(false);
    expect(saveCatalogFilterPreference).not.toHaveBeenCalled();
  });

  it("debounceia mudanças rápidas e salva somente o estado mais recente", async () => {
    vi.useFakeTimers();
    getCatalogFilterPreference.mockResolvedValue({ found: false });
    saveCatalogFilterPreference.mockResolvedValue({ saved: true });
    const { result } = renderHook(() =>
      useCatalogFilterPreferences({
        context: "groups",
        classificationSequence: 10,
        initialFilters: { search: "", status: "all", role: "all" },
        debounceMs: 300,
      }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    act(() => result.current.setFilters((current) => ({ ...current, search: "A" })));
    await act(async () => vi.advanceTimersByTimeAsync(200));
    act(() => result.current.setFilters((current) => ({ ...current, search: "ACM" })));
    await act(async () => vi.advanceTimersByTimeAsync(299));
    expect(saveCatalogFilterPreference).not.toHaveBeenCalled();

    await act(async () => vi.advanceTimersByTimeAsync(1));

    expect(saveCatalogFilterPreference).toHaveBeenCalledOnce();
    expect(saveCatalogFilterPreference).toHaveBeenCalledWith(
      "groups",
      { search: "ACM", status: "all", role: "all" },
      10,
    );
    expect(result.current.hasUnsavedChanges).toBe(false);
    expect(result.current.isSaving).toBe(false);
  });

  it("expõe falha ao restaurar e permite tentar carregar novamente", async () => {
    getCatalogFilterPreference
      .mockRejectedValueOnce(new Error("Falha de leitura"))
      .mockResolvedValueOnce({ found: true, filters: { search: "perfil salvo" } });
    const { result } = renderHook(() =>
      useCatalogFilterPreferences({
        context: "profiles",
        initialFilters: { search: "" },
      }),
    );

    await waitFor(() => expect(result.current.loadError).toBe("Falha de leitura"));
    expect(result.current.filters).toEqual({ search: "" });

    act(() => result.current.retryLoad());
    await waitFor(() => expect(result.current.filters).toEqual({ search: "perfil salvo" }));
    expect(result.current.loadError).toBe("");
    expect(getCatalogFilterPreference).toHaveBeenCalledTimes(2);
  });

  it("mantém as alterações em caso de falha no autosave e permite repetir", async () => {
    vi.useFakeTimers();
    getCatalogFilterPreference.mockResolvedValue({ found: false });
    saveCatalogFilterPreference
      .mockRejectedValueOnce(new Error("Falha ao salvar"))
      .mockResolvedValueOnce({ saved: true });
    const { result } = renderHook(() =>
      useCatalogFilterPreferences({
        context: "classifications",
        initialFilters: { search: "", status: "all" },
        debounceMs: 100,
      }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    act(() => result.current.setFilters({ search: "ACM", status: "active" }));
    await act(async () => vi.advanceTimersByTimeAsync(100));

    expect(result.current.saveError).toBe("Falha ao salvar");
    expect(result.current.filters).toEqual({ search: "ACM", status: "active" });
    expect(result.current.hasUnsavedChanges).toBe(true);

    act(() => result.current.retrySave());
    await act(async () => vi.advanceTimersByTimeAsync(100));
    expect(result.current.hasUnsavedChanges).toBe(false);
    expect(result.current.saveError).toBe("");
    expect(saveCatalogFilterPreference).toHaveBeenCalledTimes(2);
  });

  it("não sobrescreve a preferência de outra classificação quando a resposta antiga chega atrasada", async () => {
    let resolveFirst;
    getCatalogFilterPreference
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValueOnce({ found: true, filters: { search: "segunda" } });
    const { result, rerender } = renderHook(
      ({ classificationSequence }) =>
        useCatalogFilterPreferences({
          context: "groups",
          classificationSequence,
          initialFilters: { search: "" },
        }),
      { initialProps: { classificationSequence: 10 } },
    );

    await waitFor(() => expect(getCatalogFilterPreference).toHaveBeenCalledOnce());
    rerender({ classificationSequence: 11 });
    await waitFor(() => expect(result.current.filters).toEqual({ search: "segunda" }));
    await act(async () => {
      resolveFirst({ found: true, filters: { search: "obsoleta" } });
      await Promise.resolve();
    });

    expect(result.current.filters).toEqual({ search: "segunda" });
    expect(saveCatalogFilterPreference).not.toHaveBeenCalled();
  });

  it("cancela o autosave pendente quando o componente desmonta", async () => {
    vi.useFakeTimers();
    getCatalogFilterPreference.mockResolvedValue({ found: false });
    const { result, unmount } = renderHook(() =>
      useCatalogFilterPreferences({
        context: "profiles",
        initialFilters: { search: "" },
        debounceMs: 200,
      }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    act(() => result.current.setFilters({ search: "mudança" }));
    unmount();
    await act(async () => vi.advanceTimersByTimeAsync(300));

    expect(saveCatalogFilterPreference).not.toHaveBeenCalled();
  });
});
