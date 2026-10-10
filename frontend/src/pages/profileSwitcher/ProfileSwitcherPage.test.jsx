import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ProfileSwitcherPage from "./ProfileSwitcherPage";
import { saveAuthenticatedSession } from "../../utils/authenticatedSession";

const mocks = vi.hoisted(() => ({
  getAvailableUserProfiles: vi.fn(),
  setCurrentUserProfile: vi.fn(),
}));

vi.mock("../../services/admin/profiles/profileSwitcherService", () => mocks);

const profileList = {
  currentProfileCode: 10,
  profiles: [
    {
      profileCode: 10,
      description: "Perfil de Gestão",
      role: "G",
      roleName: "Gestão",
    },
    {
      profileCode: 20,
      description: "Perfil de Enfermagem",
      role: "E",
      roleName: "Enfermagem",
    },
  ],
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/trocar-perfil"]}>
      <Routes>
        <Route path="/trocar-perfil" element={<ProfileSwitcherPage />} />
        <Route path="/" element={<p>Auditorias</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  saveAuthenticatedSession({
    connection: "OPS_Projetos",
    username: "t3590",
    display_name: "Auditor Teste",
    profile_code: 10,
    profile_name: "Perfil de Gestão",
    profile_role: "G",
  });
  mocks.getAvailableUserProfiles.mockResolvedValue(profileList);
  mocks.setCurrentUserProfile.mockResolvedValue({
    profileCode: 20,
    profileName: "Perfil de Enfermagem",
    role: "E",
    roleName: "Enfermagem",
  });
});

afterEach(() => {
  cleanup();
  globalThis.applicationState.clear();
  vi.clearAllMocks();
});

describe("ProfileSwitcherPage", () => {
  it("lista os perfis e desabilita a confirmação do perfil já ativo", async () => {
    renderPage();

    expect(await screen.findByLabelText("Perfil")).toHaveValue("10");
    expect(
      screen.getByRole("option", { name: /Perfil de Enfermagem — Enfermagem/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Usar perfil" })).toBeDisabled();
  });

  it("troca o perfil, atualiza a sessão local e retorna às auditorias", async () => {
    renderPage();

    const profileSelect = await screen.findByLabelText("Perfil");
    fireEvent.change(profileSelect, { target: { value: "20" } });
    fireEvent.click(screen.getByRole("button", { name: "Usar perfil" }));

    expect(await screen.findByText("Auditorias")).toBeInTheDocument();
    expect(mocks.setCurrentUserProfile).toHaveBeenCalledWith(20);
    expect(globalThis.applicationState.get("profileCode")).toBe("20");
    expect(globalThis.applicationState.get("profileName")).toBe("Perfil de Enfermagem");
    expect(globalThis.applicationState.get("profileRole")).toBe("E");
  });

  it("mantém o usuário na tela e mostra falha ao trocar o perfil", async () => {
    mocks.setCurrentUserProfile.mockRejectedValueOnce(new Error("Perfil não autorizado"));
    renderPage();

    fireEvent.change(await screen.findByLabelText("Perfil"), {
      target: { value: "20" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Usar perfil" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Perfil não autorizado");
    expect(globalThis.applicationState.get("profileCode")).toBe("10");
    await waitFor(() => expect(screen.getByLabelText("Perfil")).toBeInTheDocument());
  });

  it("informa quando o usuário não tem perfis de auditoria elegíveis", async () => {
    mocks.getAvailableUserProfiles.mockResolvedValueOnce({
      currentProfileCode: 10,
      profiles: [],
    });

    renderPage();

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Nenhum perfil de auditoria elegível está configurado para este usuário.",
    );
  });
});
