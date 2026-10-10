import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProfileCatalogAccessContext } from "../../contexts/profileCatalogAccess";
import {
  getCatalogFilterPreference,
  saveCatalogFilterPreference,
} from "../../services/admin/catalogs/catalogFilterPreferencesService";
import * as profileService from "../../services/admin/profiles/profileAuditorsService";
import ProfileAuditorsPage from "./ProfileAuditorsPage";

vi.mock("../../services/admin/profiles/profileAuditorsService", () => ({
  deleteProfileRole: vi.fn(),
  getProfileCatalog: vi.fn(),
  getProfileCatalogAccess: vi.fn(),
  setProfileRoleActive: vi.fn(),
  setProfileRoles: vi.fn(),
}));

vi.mock("../../services/admin/catalogs/catalogFilterPreferencesService", () => ({
  getCatalogFilterPreference: vi.fn(),
  saveCatalogFilterPreference: vi.fn(),
}));

const profileRows = [
  {
    profileCode: 42,
    description: "Auditor Gestor",
    role: null,
    configurationStatus: null,
    eligible: true,
    status: "unconfigured",
  },
  {
    profileCode: 43,
    description: "Auditor Enfermagem",
    role: "E",
    configurationStatus: "A",
    eligible: true,
    status: "active",
  },
  {
    profileCode: 44,
    description: "Perfil antigo",
    role: "G",
    configurationStatus: "A",
    eligible: false,
    status: "unavailable",
  },
];

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  profileService.getProfileCatalog.mockResolvedValue(profileRows);
  profileService.setProfileRoles.mockResolvedValue({ updatedCount: 1 });
  profileService.setProfileRoleActive.mockResolvedValue({ active: false });
  profileService.deleteProfileRole.mockResolvedValue({ removed: true });
  getCatalogFilterPreference.mockResolvedValue({ found: false, filters: null });
  saveCatalogFilterPreference.mockResolvedValue({ saved: true });
});

function renderPage({
  profiles = profileRows,
  refreshAccess = vi.fn().mockResolvedValue({ canManage: true }),
} = {}) {
  profileService.getProfileCatalog.mockResolvedValue(profiles);
  render(
    <ProfileCatalogAccessContext.Provider
      value={{
        access: { bootstrapMode: true, canManage: true },
        loading: false,
        error: "",
        refreshAccess,
      }}
    >
      <MemoryRouter initialEntries={["/cadastros/perfis"]}>
        <Routes>
          <Route path="/cadastros/perfis" element={<ProfileAuditorsPage />} />
          <Route path="/" element={<p>Auditorias</p>} />
        </Routes>
      </MemoryRouter>
    </ProfileCatalogAccessContext.Provider>,
  );
  return { refreshAccess };
}

describe("ProfileAuditorsPage", () => {
  it("restaura busca, situação e papel salvos sem gravar novamente na carga", async () => {
    getCatalogFilterPreference.mockResolvedValue({
      found: true,
      filters: { filter: "Enfermagem", statusFilter: "active", roleFilter: "E" },
    });

    renderPage();

    const searchFilter = await screen.findByLabelText("Filtrar");
    await waitFor(() => expect(searchFilter).toHaveValue("Enfermagem"));
    expect(screen.getByLabelText("Filtrar perfis por situação")).toHaveValue("active");
    expect(screen.getByLabelText("Filtrar perfis por papel")).toHaveValue("E");
    expect(screen.getByText("Auditor Enfermagem")).toBeInTheDocument();
    expect(screen.queryByText("Auditor Gestor")).not.toBeInTheDocument();
    expect(getCatalogFilterPreference).toHaveBeenCalledWith("profiles", null);
    expect(saveCatalogFilterPreference).not.toHaveBeenCalled();
  });

  it("salva automaticamente a combinação mais recente dos filtros no contexto de perfis", async () => {
    renderPage();

    const searchFilter = await screen.findByLabelText("Filtrar");
    await waitFor(() => expect(getCatalogFilterPreference).toHaveBeenCalledOnce());
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    vi.useFakeTimers();
    fireEvent.change(searchFilter, { target: { value: "Auditor" } });
    await act(async () => vi.advanceTimersByTimeAsync(300));
    fireEvent.change(screen.getByLabelText("Filtrar perfis por situação"), {
      target: { value: "active" },
    });
    fireEvent.change(screen.getByLabelText("Filtrar perfis por papel"), {
      target: { value: "E" },
    });
    await act(async () => vi.advanceTimersByTimeAsync(499));
    expect(saveCatalogFilterPreference).not.toHaveBeenCalled();

    await act(async () => vi.advanceTimersByTimeAsync(1));

    expect(saveCatalogFilterPreference).toHaveBeenCalledOnce();
    expect(saveCatalogFilterPreference).toHaveBeenCalledWith(
      "profiles",
      { filter: "Auditor", statusFilter: "active", roleFilter: "E" },
      null,
    );
  });

  it("filtra pelo papel e mantém visíveis perfis que não estão mais elegíveis", async () => {
    renderPage();

    expect(await screen.findByText("Auditor Gestor")).toBeInTheDocument();
    expect(screen.getByText("Perfil antigo")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Filtrar perfis por papel"), { target: { value: "E" } });

    expect(screen.getByText("Auditor Enfermagem")).toBeInTheDocument();
    expect(screen.queryByText("Auditor Gestor")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Filtrar perfis por papel"), {
      target: { value: "all" },
    });
    expect(screen.getByLabelText("Selecionar Perfil antigo")).toBeEnabled();
  });

  it("aplica Gestão aos perfis selecionados usando o seletor do cabeçalho", async () => {
    const { refreshAccess } = renderPage();
    await screen.findByText("Auditor Gestor");

    fireEvent.click(screen.getByLabelText("Selecionar Auditor Gestor"));
    fireEvent.change(screen.getByLabelText("Papel para os perfis selecionados"), {
      target: { value: "G" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar papel" }));

    await waitFor(() => expect(profileService.setProfileRoles).toHaveBeenCalledWith([42], "G"));
    expect(profileService.getProfileCatalog).toHaveBeenCalledTimes(2);
    expect(refreshAccess).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Papel “Gestão” aplicado a 1 perfil(is).",
    );
  });

  it("permite excluir configuração indisponível, sem habilitar aplicação de papel", async () => {
    renderPage();
    await screen.findByText("Perfil antigo");

    fireEvent.click(screen.getByLabelText("Selecionar Perfil antigo"));
    fireEvent.change(screen.getByLabelText("Papel para os perfis selecionados"), {
      target: { value: "E" },
    });
    expect(screen.getByRole("button", { name: "Aplicar papel" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      "O cadastro do Tasy não será alterado.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Excluir configuração" }));
    await waitFor(() => expect(profileService.deleteProfileRole).toHaveBeenCalledWith(44));
  });

  it("fecha o diálogo de exclusão ao cancelar", async () => {
    renderPage();
    await screen.findByText("Perfil antigo");

    fireEvent.click(screen.getByLabelText("Selecionar Perfil antigo"));
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("inativa o perfil selecionado e atualiza catálogo e permissão", async () => {
    const { refreshAccess } = renderPage();
    await screen.findByText("Auditor Enfermagem");

    fireEvent.click(screen.getByLabelText("Selecionar Auditor Enfermagem"));
    fireEvent.click(screen.getByRole("button", { name: "Inativar" }));

    await waitFor(() =>
      expect(profileService.setProfileRoleActive).toHaveBeenCalledWith(43, false, "E"),
    );
    expect(profileService.getProfileCatalog).toHaveBeenCalledTimes(2);
    expect(refreshAccess).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Configuração do perfil “Auditor Enfermagem” inativada.",
    );
  });

  it("reativa perfil inativo com o papel já configurado e atualiza o acesso", async () => {
    const inactiveProfiles = profileRows.map((profile) =>
      profile.profileCode === 43
        ? { ...profile, configurationStatus: "I", status: "inactive" }
        : profile,
    );
    const { refreshAccess } = renderPage({ profiles: inactiveProfiles });
    await screen.findByText("Auditor Enfermagem");

    fireEvent.click(screen.getByLabelText("Selecionar Auditor Enfermagem"));
    fireEvent.click(screen.getByRole("button", { name: "Reativar" }));

    await waitFor(() =>
      expect(profileService.setProfileRoleActive).toHaveBeenCalledWith(43, true, "E"),
    );
    expect(profileService.getProfileCatalog).toHaveBeenCalledTimes(2);
    expect(refreshAccess).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Configuração do perfil “Auditor Enfermagem” reativada.",
    );
  });

  it.each([
    ["inativar", "active", "Inativar", false],
    ["reativar", "inactive", "Reativar", true],
  ])("exibe erro ao falhar ao %s um perfil", async (_action, status, button, active) => {
    const profiles = profileRows.map((profile) =>
      profile.profileCode === 43
        ? { ...profile, configurationStatus: active ? "I" : "A", status }
        : profile,
    );
    const refreshAccess = vi.fn().mockResolvedValue({ canManage: true });
    profileService.setProfileRoleActive.mockRejectedValueOnce(
      new Error("Falha ao salvar situação."),
    );
    renderPage({ profiles, refreshAccess });
    await screen.findByText("Auditor Enfermagem");

    fireEvent.click(screen.getByLabelText("Selecionar Auditor Enfermagem"));
    fireEvent.click(screen.getByRole("button", { name: button }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Falha ao salvar situação.");
    expect(profileService.setProfileRoleActive).toHaveBeenCalledWith(43, active, "E");
    expect(refreshAccess).not.toHaveBeenCalled();
  });
});
