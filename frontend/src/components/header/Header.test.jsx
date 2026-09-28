import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import Header from "./Header";
import { updateAuthenticatedProfile } from "../../utils/authenticatedSession";
import { getAvailableUserProfiles } from "../../services/profileSwitcherService";

vi.mock("../../services/profileSwitcherService", () => ({
  getAvailableUserProfiles: vi.fn(),
}));

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.clearAllMocks();
});

describe("Header", () => {
  it.each([
    ["Gestão", "is-management"],
    ["Enfermagem", "is-nursing"],
    ["Médica", "is-medical"],
  ])(
    "diferencia o papel %s por cor e mantém o nome completo no hint",
    async (roleName, colorClass) => {
      sessionStorage.setItem("profileCode", "10");
      sessionStorage.setItem("profileName", "OPS - Contas Intercâmbio - Auditoria longa");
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
    sessionStorage.setItem("profileName", "Perfil de Gestão");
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
