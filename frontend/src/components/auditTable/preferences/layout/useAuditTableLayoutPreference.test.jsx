import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import useAuditTableLayoutPreference from "./useAuditTableLayoutPreference";
import { getAuditTablePreference } from "../../../../services/audit/preferences/auditTablePreferencesService";

vi.mock("../../../../services/audit/preferences/auditTablePreferencesService", () => ({
  getAuditTablePreference: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("useAuditTableLayoutPreference", () => {
  it("carrega automaticamente o layout salvo e aplica a normalização", async () => {
    getAuditTablePreference.mockResolvedValue({
      source: "profile",
      scopeKey: "15",
      found: true,
      updatedBy: "ZE",
      preference: {
        columnOrder: ["provider", "status"],
        visibleColumnIds: ["provider"],
        columnWidths: { provider: 360 },
      },
    });

    const { result } = renderHook(() => useAuditTableLayoutPreference());

    await waitFor(() => expect(result.current.isLoadingPreference).toBe(false));
    expect(getAuditTablePreference).toHaveBeenCalledWith("layout", "auto");
    expect(result.current.columnLayout).toMatchObject({
      columnOrder: expect.arrayContaining(["status", "provider"]),
      visibleColumnIds: [
        "status",
        "providerCode",
        "provider",
        "providerProtocolNumber",
        "attendanceDate",
        "beneficiaryType",
      ],
      columnWidths: { provider: 360 },
    });
    expect(result.current.preferenceOrigin).toMatchObject({ source: "profile", updatedBy: "ZE" });
  });

  it("usa o padrão do sistema quando a API não encontra preferência automática", async () => {
    getAuditTablePreference.mockResolvedValue({ source: "system", found: false });
    const { result } = renderHook(() => useAuditTableLayoutPreference());

    await waitFor(() => expect(result.current.isLoadingPreference).toBe(false));
    expect(result.current.columnLayout.columnWidths).toEqual({});
    expect(result.current.preferenceOrigin.source).toBe("system");
  });

  it("registra erro de carregamento sem impedir o uso do layout padrão", async () => {
    getAuditTablePreference.mockRejectedValue(new Error("Oracle indisponível"));
    const { result } = renderHook(() => useAuditTableLayoutPreference());

    await waitFor(() => expect(result.current.isLoadingPreference).toBe(false));
    expect(result.current.preferenceLoadError).toBe("Oracle indisponível");
    expect(result.current.columnLayout.visibleColumnIds[0]).toBe("status");
  });

  it("atualiza a largura por ID sem descartar a origem carregada", async () => {
    getAuditTablePreference.mockResolvedValue({ source: "system", found: false });
    const { result } = renderHook(() => useAuditTableLayoutPreference());
    await waitFor(() => expect(result.current.isLoadingPreference).toBe(false));

    act(() => result.current.updateColumnWidth("provider", 390));

    expect(result.current.columnLayout.columnWidths).toEqual({ provider: 390 });
    expect(result.current.preferenceOrigin.source).toBe("system");
  });
});
