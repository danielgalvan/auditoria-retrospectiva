import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useUserAuditorsPage } from "./useUserAuditorsPage";

const mocks = vi.hoisted(() => ({
  clearUserAuditorRoles: vi.fn(),
  getUserAuditorCatalog: vi.fn(),
  setUserAuditorRoles: vi.fn(),
  preferenceContexts: [],
  retryFilterLoad: vi.fn(),
  retryFilterSave: vi.fn(),
}));

vi.mock("../../services/admin/profiles/userAuditorsService", () => ({
  clearUserAuditorRoles: mocks.clearUserAuditorRoles,
  getUserAuditorCatalog: mocks.getUserAuditorCatalog,
  setUserAuditorRoles: mocks.setUserAuditorRoles,
}));

vi.mock("../../hooks/useCatalogFilterPreferences", async () => {
  const React = await import("react");
  return {
    useCatalogFilterPreferences: ({ context, initialFilters }) => {
      mocks.preferenceContexts.push(context);
      const [filters, setFilters] = React.useState(initialFilters);
      return {
        filters,
        setFilters,
        loadError: "",
        saveError: "",
        isSaving: false,
        retryLoad: mocks.retryFilterLoad,
        retrySave: mocks.retryFilterSave,
      };
    },
  };
});

const users = [
  { username: "T1", name: "Ana Médica", role: "M", eligible: true },
  { username: "T2", name: "Bruno", role: null, eligible: true },
  { username: "T3", name: "Conta inativa", role: null, eligible: false },
];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.preferenceContexts.length = 0;
  mocks.getUserAuditorCatalog.mockResolvedValue(users);
  mocks.setUserAuditorRoles.mockResolvedValue({ updatedCount: 1 });
  mocks.clearUserAuditorRoles.mockResolvedValue({ deletedCount: 1 });
});

describe("useUserAuditorsPage", () => {
  it("carrega usuários, usa o contexto próprio de filtros e filtra por nome e papel", async () => {
    const { result } = renderHook(() => useUserAuditorsPage());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mocks.preferenceContexts).toContain("user_auditors");
    expect(result.current.users).toEqual(users);

    act(() => {
      result.current.setFilter("médica");
    });
    expect(result.current.visibleUsers.map((user) => user.username)).toEqual(["T1"]);

    act(() => {
      result.current.setFilter("");
      result.current.setRoleFilter("none");
    });
    expect(result.current.visibleUsers.map((user) => user.username)).toEqual(["T2", "T3"]);
  });

  it("seleciona somente usuários elegíveis, aplica papel e recarrega o catálogo", async () => {
    const { result } = renderHook(() => useUserAuditorsPage());
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      result.current.toggleVisibleUsers(true);
      result.current.setBulkRole("E");
    });
    expect(result.current.selectedUsernames).toEqual(["T1", "T2"]);
    expect(result.current.allVisibleSelected).toBe(true);
    expect(result.current.canApplyRole).toBe(true);

    await act(async () => {
      await result.current.applyRoleToSelected();
    });

    expect(mocks.setUserAuditorRoles).toHaveBeenCalledWith(["T1", "T2"], "E");
    expect(mocks.getUserAuditorCatalog).toHaveBeenCalledTimes(2);
    expect(result.current.selectedUsernames).toEqual([]);
    expect(result.current.bulkRole).toBe("");
    expect(result.current.feedback).toBe("Papel “Enfermagem” aplicado a 1 usuário(s).");
  });

  it("remove papel apenas dos selecionados configurados", async () => {
    const { result } = renderHook(() => useUserAuditorsPage());
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => result.current.toggleUser("T1"));
    await act(async () => {
      await result.current.clearRoleFromSelected();
    });

    expect(mocks.clearUserAuditorRoles).toHaveBeenCalledWith(["T1"]);
    expect(result.current.feedback).toBe("Papel removido de 1 usuário(s).");
    expect(result.current.selectedUsernames).toEqual([]);
  });

  it("apresenta falha ao carregar e permite tentar novamente", async () => {
    mocks.getUserAuditorCatalog
      .mockRejectedValueOnce(new Error("Oracle indisponível"))
      .mockResolvedValueOnce(users);
    const { result } = renderHook(() => useUserAuditorsPage());

    await waitFor(() => expect(result.current.error).toBe("Oracle indisponível"));
    await act(async () => result.current.loadUsers());

    expect(result.current.users).toEqual(users);
    expect(result.current.error).toBe("");
  });

  it("impede alteração quando a seleção contém usuário inelegível e exibe falha ao salvar", async () => {
    const { result } = renderHook(() => useUserAuditorsPage());
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      result.current.toggleUser("T3");
      result.current.setBulkRole("M");
    });
    expect(result.current.canApplyRole).toBe(false);
    await act(async () => result.current.applyRoleToSelected());
    expect(mocks.setUserAuditorRoles).not.toHaveBeenCalled();

    act(() => result.current.toggleUser("T3"));
    act(() => result.current.toggleUser("T2"));
    mocks.setUserAuditorRoles.mockRejectedValueOnce(new Error("Falha ao salvar"));
    await act(async () => result.current.applyRoleToSelected());

    expect(result.current.error).toBe("Falha ao salvar");
    expect(result.current.busy).toBe(false);
  });

  it("apresenta falha ao remover papel sem perder a seleção", async () => {
    mocks.clearUserAuditorRoles.mockRejectedValue(new Error("Último gestor"));
    const { result } = renderHook(() => useUserAuditorsPage());
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => result.current.toggleUser("T1"));
    await act(async () => result.current.clearRoleFromSelected());

    expect(result.current.error).toBe("Último gestor");
    expect(result.current.selectedUsernames).toEqual(["T1"]);
  });
});
