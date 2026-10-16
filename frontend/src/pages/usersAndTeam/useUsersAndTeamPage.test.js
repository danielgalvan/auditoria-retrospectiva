import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearUserAuditorRoles,
  getUserAuditorCatalog,
  setUserAuditorRoles,
} from "../../services/admin/profiles/userAuditorsService";
import { useUsersAndTeamPage } from "./useUsersAndTeamPage";

const mocks = vi.hoisted(() => ({
  clearUserAuditorRoles: vi.fn(),
  getUserAuditorCatalog: vi.fn(),
  getInterchangeDoctorCatalog: vi.fn(),
  setUserAuditorRoles: vi.fn(),
}));

vi.mock("../../services/admin/profiles/userAuditorsService", () => ({
  clearUserAuditorRoles: mocks.clearUserAuditorRoles,
  getUserAuditorCatalog: mocks.getUserAuditorCatalog,
  setUserAuditorRoles: mocks.setUserAuditorRoles,
}));

vi.mock("../../services/interchange/doctors/interchangeDoctorsService", () => ({
  getInterchangeDoctorCatalog: mocks.getInterchangeDoctorCatalog,
}));

const userAuditors = [
  {
    username: "both",
    name: "Ana",
    role: "G",
    eligible: true,
    functionEligible: true,
    configured: true,
  },
  {
    username: "function",
    name: "Bia",
    role: "M",
    eligible: true,
    functionEligible: true,
    configured: true,
  },
  {
    username: "none",
    name: "Caio",
    role: null,
    eligible: false,
    functionEligible: false,
    configured: false,
  },
  {
    username: "inactive",
    name: "Dora",
    role: null,
    eligible: false,
    functionEligible: false,
    configured: false,
  },
];

const teamMembers = [
  { code: "1", username: "BOTH", name: "Ana no grupo", tasyStatus: "A" },
  { code: "2", username: "group", name: "Eli", tasyStatus: "A" },
  { code: "3", username: "inactive", name: "Dora no grupo", tasyStatus: "I" },
  { code: "4", username: "", name: "Sem usuário", tasyStatus: "A" },
];

async function renderLoadedHook() {
  const hook = renderHook(() => useUsersAndTeamPage());
  await waitFor(() => expect(hook.result.current.loading).toBe(false));
  return hook;
}

beforeEach(() => {
  mocks.clearUserAuditorRoles.mockReset();
  mocks.getUserAuditorCatalog.mockReset();
  mocks.getInterchangeDoctorCatalog.mockReset();
  mocks.setUserAuditorRoles.mockReset();
  mocks.getUserAuditorCatalog.mockResolvedValue(userAuditors);
  mocks.getInterchangeDoctorCatalog.mockResolvedValue(teamMembers);
  mocks.setUserAuditorRoles.mockResolvedValue({ updatedCount: 1 });
  mocks.clearUserAuditorRoles.mockResolvedValue({ deletedCount: 1 });
});

describe("useUsersAndTeamPage", () => {
  it("une os catálogos sem duplicar usuário e classifica os quatro estados do Tasy", async () => {
    const { result } = await renderLoadedHook();

    expect(result.current.rows).toHaveLength(6);
    expect(
      result.current.rows.find(({ username }) => username === "both").interfaceUser,
    ).toMatchObject({
      role: "G",
      teamMember: true,
    });
    expect(
      result.current.rows.find(({ username }) => username === "inactive").interfaceUser,
    ).toMatchObject({
      teamMember: false,
    });

    const expectedUsers = {
      both: ["both"],
      function: ["function"],
      team: ["group", ""],
      none: ["inactive", "none"],
    };

    for (const [filter, usernames] of Object.entries(expectedUsers)) {
      act(() => result.current.setTasyLinkFilter(filter));
      expect(result.current.visibleRows.map(({ username }) => username).sort()).toEqual(
        [...usernames].sort(),
      );
    }
  });

  it("combina a busca normalizada e o filtro de papel com o filtro Tasy", async () => {
    const { result } = await renderLoadedHook();

    act(() => {
      result.current.setFilter("  DORA ");
      result.current.setTasyLinkFilter("none");
    });
    expect(result.current.visibleRows.map(({ username }) => username)).toEqual(["inactive"]);

    act(() => {
      result.current.setFilter("");
      result.current.setTasyLinkFilter("all");
      result.current.setRoleFilter("none");
    });
    expect(result.current.visibleRows.map(({ username }) => username)).toEqual([
      "none",
      "inactive",
      "group",
      "",
    ]);

    act(() => {
      result.current.setRoleFilter("M");
    });
    expect(result.current.visibleRows.map(({ username }) => username)).toEqual(["function"]);
  });

  it("seleciona e desmarca somente as linhas visíveis e calcula usuários elegíveis para ações", async () => {
    const { result } = await renderLoadedHook();

    act(() => result.current.toggleVisibleRows(true));
    expect(result.current.allVisibleSelected).toBe(true);
    expect(result.current.someVisibleSelected).toBe(true);
    expect(result.current.selectedInterfaceUsers.map(({ username }) => username).sort()).toEqual([
      "both",
      "function",
      "group",
    ]);
    expect(
      result.current.selectedInterfaceUsersWithRole.map(({ username }) => username).sort(),
    ).toEqual(["both", "function"]);

    act(() => result.current.toggleRow("user:both"));
    expect(result.current.allVisibleSelected).toBe(false);
    expect(result.current.someVisibleSelected).toBe(true);

    act(() => result.current.toggleVisibleRows(false));
    expect(result.current.selectedKeys).toEqual([]);
    expect(result.current.someVisibleSelected).toBe(false);
  });

  it("aplica papel em lote, limpa a seleção e atualiza o catálogo", async () => {
    const { result } = await renderLoadedHook();
    act(() => {
      result.current.toggleRow("user:both");
      result.current.setBulkRole("M");
    });

    await act(async () => result.current.applyRole());

    expect(setUserAuditorRoles).toHaveBeenCalledWith(["both"], "M");
    expect(result.current.feedback).toBe("Papel “Médica” aplicado a 1 usuário(s).");
    expect(result.current.selectedKeys).toEqual([]);
    expect(result.current.bulkRole).toBe("");
    expect(result.current.busy).toBe(false);
    expect(getUserAuditorCatalog).toHaveBeenCalledTimes(2);
  });

  it("não salva sem papel ou sem usuário elegível e informa falha ao salvar", async () => {
    const { result } = await renderLoadedHook();

    await act(async () => result.current.applyRole());
    act(() => {
      result.current.toggleRow("user:none");
      result.current.setBulkRole("M");
    });
    await act(async () => result.current.applyRole());
    expect(setUserAuditorRoles).not.toHaveBeenCalled();

    act(() => result.current.toggleRow("user:both"));
    mocks.setUserAuditorRoles.mockRejectedValueOnce(new Error("Falha ao salvar papel"));
    await act(async () => result.current.applyRole());

    expect(result.current.error).toBe("Falha ao salvar papel");
    expect(result.current.busy).toBe(false);
    expect(result.current.selectedKeys).toContain("user:both");

    mocks.setUserAuditorRoles.mockRejectedValueOnce(new Error(""));
    await act(async () => result.current.applyRole());
    expect(result.current.error).toBe("Não foi possível alterar os papéis dos usuários.");
  });

  it("remove papéis configurados e preserva a seleção ao ocorrer falha", async () => {
    const { result } = await renderLoadedHook();
    act(() => result.current.toggleRow("user:both"));

    await act(async () => result.current.removeInterfaceRole());

    expect(clearUserAuditorRoles).toHaveBeenCalledWith(["both"]);
    expect(result.current.feedback).toBe("Papel removido de 1 usuário(s).");
    expect(result.current.selectedKeys).toEqual([]);

    act(() => result.current.toggleRow("user:function"));
    mocks.clearUserAuditorRoles.mockRejectedValueOnce(new Error("Falha ao remover papel"));
    await act(async () => result.current.removeInterfaceRole());

    expect(result.current.error).toBe("Falha ao remover papel");
    expect(result.current.busy).toBe(false);
    expect(result.current.selectedKeys).toContain("user:function");

    mocks.clearUserAuditorRoles.mockRejectedValueOnce(new Error(""));
    await act(async () => result.current.removeInterfaceRole());
    expect(result.current.error).toBe("Não foi possível remover os papéis dos usuários.");
  });

  it("mostra erro de carregamento e permite tentar novamente", async () => {
    mocks.getInterchangeDoctorCatalog.mockRejectedValueOnce(new Error("Tasy indisponível"));
    const { result } = renderHook(() => useUsersAndTeamPage());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe("Tasy indisponível");

    mocks.getInterchangeDoctorCatalog.mockRejectedValueOnce(new Error(""));
    await act(async () => result.current.loadDirectory());
    expect(result.current.error).toBe("Não foi possível carregar os usuários e a equipe.");

    mocks.getInterchangeDoctorCatalog.mockResolvedValueOnce(teamMembers);
    await act(async () => result.current.loadDirectory());

    expect(result.current.error).toBe("");
    expect(result.current.rows).toHaveLength(6);
  });
});
