import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  deleteAuditTablePreference,
  getAuditTablePreference,
  saveAuditTablePreference,
} from "../../../services/auditTablePreferencesService";
import {
  DEFAULT_BILLING_ITEM_COLUMN_ORDER,
  BILLING_ITEM_VALUE_COLUMN_ORDER,
} from "./billingItemColumns";
import {
  normalizeBillingItemsPreference,
  useBillingItemsPreferences,
} from "./useBillingItemsPreferences";

vi.mock("../../../services/auditTablePreferencesService", () => ({
  deleteAuditTablePreference: vi.fn(),
  getAuditTablePreference: vi.fn(),
  saveAuditTablePreference: vi.fn(),
}));

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  getAuditTablePreference.mockResolvedValue({ found: false, preference: null });
  saveAuditTablePreference.mockResolvedValue({});
  deleteAuditTablePreference.mockResolvedValue({ removed: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("useBillingItemsPreferences", () => {
  it("carrega do banco as colunas, larguras e ordenação do usuário", async () => {
    getAuditTablePreference.mockResolvedValueOnce({
      found: true,
      preference: {
        version: 2,
        columnOrder: ["status", "provider", "type"],
        columnWidths: { provider: 300 },
        sortColumnId: "provider",
        sortDirection: "desc",
      },
    });

    const { result } = renderHook(() => useBillingItemsPreferences());
    await waitFor(() => expect(result.current.ready).toBe(true));

    expect(getAuditTablePreference).toHaveBeenCalledWith("layout", "user", "billing_items");
    expect(result.current.columnOrder.slice(0, 3)).toEqual(["status", "provider", "type"]);
    expect(result.current.columnWidths).toEqual({ provider: 300 });
    expect(result.current.sortColumnId).toBe("provider");
    expect(result.current.sortDirection).toBe("desc");
    expect(saveAuditTablePreference).not.toHaveBeenCalled();
  });

  it("salva ordem, largura e ordenação juntas após o debounce", async () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useBillingItemsPreferences());
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.ready).toBe(true);

    act(() => {
      result.current.setColumnOrder(["status", "provider", "number"]);
      result.current.setColumnWidth("type", 240);
      result.current.setSort("type", "asc");
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(saveAuditTablePreference).toHaveBeenCalledOnce();
    expect(saveAuditTablePreference).toHaveBeenCalledWith(
      "layout",
      "user",
      expect.objectContaining({
        columnOrder: [
          "status",
          "provider",
          "number",
          "guideNumber",
          "protocolNumber",
          "batch",
          "type",
          "requestingProvider",
          "calculatedValue",
          "releasedValue",
          "auditedValue",
        ],
        columnWidths: { type: 240 },
        sortColumnId: "type",
        sortDirection: "asc",
      }),
      "billing_items",
    );
  });

  it("restaura todos os padrões e exclui a configuração do banco", async () => {
    getAuditTablePreference.mockResolvedValueOnce({
      found: true,
      preference: {
        version: 2,
        columnOrder: ["status", "provider", "type"],
        columnWidths: { type: 330 },
        sortColumnId: "number",
        sortDirection: "desc",
      },
    });
    const { result } = renderHook(() => useBillingItemsPreferences());
    await waitFor(() => expect(result.current.ready).toBe(true));

    await act(async () => {
      await result.current.restoreDefaults();
    });

    expect(deleteAuditTablePreference).toHaveBeenCalledWith(
      "layout",
      "user",
      "billing_items",
      true,
    );
    expect(result.current.columnOrder).toEqual(DEFAULT_BILLING_ITEM_COLUMN_ORDER);
    expect(result.current.columnWidths).toEqual({});
    expect(result.current.sortColumnId).toBeNull();
    expect(result.current.sortDirection).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it("preserva a configuração atual se a exclusão para restaurar falhar", async () => {
    getAuditTablePreference.mockResolvedValueOnce({
      found: true,
      preference: {
        version: 2,
        columnOrder: ["status", "provider", "type"],
        columnWidths: { type: 330 },
        sortColumnId: "number",
        sortDirection: "desc",
      },
    });
    deleteAuditTablePreference.mockRejectedValueOnce(new Error("Banco indisponível."));

    const { result } = renderHook(() => useBillingItemsPreferences());
    await waitFor(() => expect(result.current.ready).toBe(true));

    await act(async () => {
      await result.current.restoreDefaults();
    });

    expect(result.current.columnOrder.slice(0, 3)).toEqual(["status", "provider", "type"]);
    expect(result.current.columnWidths).toEqual({ type: 330 });
    expect(result.current.sortColumnId).toBe("number");
    expect(result.current.error).toContain("Banco indisponível");
  });

  it("migra configurações locais antigas para a preferência do banco", async () => {
    window.sessionStorage.setItem("username", "t3590");
    window.localStorage.setItem(
      "audit-billing-items-column-layout:t3590",
      JSON.stringify({
        version: 2,
        columnOrder: ["status", "provider", "number"],
        columnWidths: { provider: 310 },
      }),
    );
    window.localStorage.setItem(
      "audit-billing-items-sort:t3590",
      JSON.stringify({ sortColumnId: "provider", sortDirection: "asc" }),
    );

    vi.useFakeTimers();
    const { result } = renderHook(() => useBillingItemsPreferences());
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(result.current.columnWidths.provider).toBe(310);
    expect(result.current.sortColumnId).toBe("provider");
    expect(saveAuditTablePreference).toHaveBeenCalledOnce();
    expect(window.localStorage.getItem("audit-billing-items-sort:t3590")).toBeNull();
  });

  it("normaliza largura mínima e a ordem padrão dos valores", () => {
    const normalized = normalizeBillingItemsPreference({
      version: 1,
      columnOrder: ["status", "number", "calculatedValue", "releasedValue", "auditedValue"],
      columnWidths: { type: 10 },
    });

    expect(normalized.columnWidths.type).toBe(75);
    expect(normalized.columnOrder.slice(2, 5)).toEqual(BILLING_ITEM_VALUE_COLUMN_ORDER);
  });
});
