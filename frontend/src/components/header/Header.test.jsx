import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import Header from "./Header";
import {
  saveAuthenticatedSession,
  updateAuthenticatedProfile,
} from "../../utils/authenticatedSession";
import { getAvailableUserProfiles } from "../../services/admin/profiles/profileSwitcherService";
import { logout } from "../../services/auth/authService";

vi.mock("../../services/auth/authService", () => ({ logout: vi.fn() }));

vi.mock("../../services/admin/profiles/profileSwitcherService", () => ({
  getAvailableUserProfiles: vi.fn(),
}));

afterEach(() => {
  cleanup();
  globalThis.applicationState.clear();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("Header", () => {
  it.each([false, true])(
    "limpa sessão e volta ao login mesmo se o logout falhar: %s",
    async (failure) => {
      globalThis.applicationState.set("loggedUser", "Auditor");
      globalThis.applicationState.set("connection", "OPS_Projetos");
      vi.spyOn(console, "error").mockImplementation(() => {});
      if (failure) logout.mockRejectedValue(new Error("offline"));
      else logout.mockResolvedValue({});
      render(
        <MemoryRouter initialEntries={["/audits"]}>
          <Routes>
            <Route path="/audits" element={<Header />} />
            <Route path="/login" element={<p>Login encerrado</p>} />
          </Routes>
        </MemoryRouter>,
      );
      fireEvent.click(screen.getByRole("button", { name: "Sair" }));
      expect(await screen.findByText("Login encerrado")).toBeInTheDocument();
      expect(globalThis.applicationState.get("loggedUser")).toBeNull();
      expect(globalThis.applicationState.get("connection")).toBeNull();
      expect(logout).toHaveBeenCalledOnce();
    },
  );

  it("ignora identificação do perfil antigo depois da troca de perfil", async () => {
    let load;
    saveAuthenticatedSession({
      profile_code: 10,
      profile_name: "Perfil de Gestão",
      profile_role: "",
    });
    getAvailableUserProfiles.mockReturnValueOnce(
      new Promise((resolve) => {
        load = resolve;
      }),
    );
    render(
      <MemoryRouter>
        <Header />
      </MemoryRouter>,
    );
    act(() =>
      updateAuthenticatedProfile({
        profileCode: 20,
        profileName: "Enfermagem",
        roleName: "Enfermagem",
      }),
    );
    await act(async () => load({ profiles: [{ profileCode: 10, roleName: "Gestão" }] }));
    await waitFor(() =>
      expect(globalThis.applicationState.get("profileRoleName")).toBe("Enfermagem"),
    );
    expect(screen.queryByText("Gestão")).not.toBeInTheDocument();
  });
  it.each([
    ["Gestão", "is-management"],
    ["Enfermagem", "is-nursing"],
    ["Médica", "is-medical"],
  ])(
    "diferencia o papel %s por cor e mantém o nome completo no hint",
    async (roleName, colorClass) => {
      globalThis.applicationState.set("profileCode", "10");
      globalThis.applicationState.set("profileName", "OPS - Contas Intercâmbio - Auditoria longa");
      getAvailableUserProfiles.mockResolvedValue({
        profiles: [{ profileCode: 10, roleName }],
      });

      render(
        <MemoryRouter>
          <Header />
        </MemoryRouter>,
      );

      const profile = await screen.findByTitle(
        `Perfil: OPS - Contas Intercâmbio - Auditoria longa — ${roleName}`,
      );
      expect(profile).toHaveAttribute(
        "title",
        `Perfil: OPS - Contas Intercâmbio - Auditoria longa — ${roleName}`,
      );
      expect(screen.getByText(roleName)).toHaveClass(colorClass);
    },
  );

  it("atualiza o perfil exibido quando a sessão troca de perfil", () => {
    saveAuthenticatedSession({
      profile_code: 10,
      profile_name: "Perfil de Gestão",
      profile_role: "G",
    });
    render(
      <MemoryRouter>
        <Header />
      </MemoryRouter>,
    );

    expect(screen.getByText("Perfil de Gestão")).toBeInTheDocument();

    act(() =>
      updateAuthenticatedProfile({
        profileCode: 20,
        profileName: "Perfil de Enfermagem",
        roleName: "Enfermagem",
      }),
    );

    expect(screen.getByText("Perfil de Enfermagem")).toBeInTheDocument();
    expect(screen.getByText("Enfermagem")).toBeInTheDocument();
    expect(screen.queryByText("Perfil de Gestão")).not.toBeInTheDocument();
  });
});
