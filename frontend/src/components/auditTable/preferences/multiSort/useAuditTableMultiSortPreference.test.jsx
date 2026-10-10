import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import useAuditTableMultiSortPreference from "./useAuditTableMultiSortPreference";
import { getAuditTablePreference } from "../../../../services/audit/preferences/auditTablePreferencesService";

vi.mock("../../../../services/audit/preferences/auditTablePreferencesService", () => ({
  getAuditTablePreference: vi.fn(),
}));

const visibleColumnIds = ["status", "auditNumber", "provider"];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("useAuditTableMultiSortPreference", () => {
  it("aguarda o layout estar pronto e carrega a ordenação automática só com colunas visíveis", async () => {
    getAuditTablePreference.mockResolvedValue({
      source: "profile",
      found: true,
      updatedBy: "ZE",
      preference: {
        criteria: [
          { columnId: "provider", direction: "desc" },
          { columnId: "beneficiary", direction: "asc" },
          { columnId: "auditNumber", direction: "invalid" },
        ],
      },
    });
    const { result, rerender } = renderHook(
      ({ enabled }) => useAuditTableMultiSortPreference({ enabled, visibleColumnIds }),
      { initialProps: { enabled: false } },
    );

    expect(getAuditTablePreference).not.toHaveBeenCalled();
    rerender({ enabled: true });
    await waitFor(() => expect(result.current.isLoadingPreference).toBe(false));

    expect(getAuditTablePreference).toHaveBeenCalledOnce();
    expect(getAuditTablePreference).toHaveBeenCalledWith("multi_sort", "auto");
    expect(result.current.criteria).toEqual([
      { columnId: "provider", direction: "desc" },
      { columnId: "auditNumber", direction: "asc" },
    ]);
    expect(result.current.preferenceOrigin).toMatchObject({ source: "profile", updatedBy: "ZE" });
  });

  it("usa critérios vazios quando não há configuração e registra erros da API", async () => {
    getAuditTablePreference.mockResolvedValue({ source: "system", found: false });
    const { result, rerender } = renderHook(
      ({ enabled }) => useAuditTableMultiSortPreference({ enabled, visibleColumnIds }),
      { initialProps: { enabled: false } },
    );
    rerender({ enabled: true });
    await waitFor(() => expect(result.current.isLoadingPreference).toBe(false));
    expect(result.current.criteria).toEqual([]);
    expect(result.current.preferenceOrigin.source).toBe("system");

    cleanup();
    getAuditTablePreference.mockRejectedValue(new Error("Oracle indisponível"));
    const failed = renderHook(() =>
      useAuditTableMultiSortPreference({ enabled: true, visibleColumnIds }),
    );
    await waitFor(() => expect(failed.result.current.isLoadingPreference).toBe(false));
    expect(failed.result.current.preferenceLoadError).toBe("Oracle indisponível");
  });

  it("ativa uma preferência explicitamente e permite remover critérios da tela atual", async () => {
    getAuditTablePreference.mockResolvedValue({ source: "system", found: false });
    const { result } = renderHook(() =>
      useAuditTableMultiSortPreference({ enabled: true, visibleColumnIds }),
    );
    await waitFor(() => expect(result.current.isLoadingPreference).toBe(false));

    act(() => {
      result.current.activatePreference({
        source: "user",
        found: true,
        updatedBy: "DANIEL",
        preference: {
          criteria: [{ columnId: "provider", direction: "desc" }],
        },
      });
    });

    expect(result.current.criteria).toEqual([{ columnId: "provider", direction: "desc" }]);
    expect(result.current.preferenceOrigin).toMatchObject({ source: "user", updatedBy: "DANIEL" });
    act(() => result.current.setCriteria([]));
    expect(result.current.criteria).toEqual([]);
  });
});
