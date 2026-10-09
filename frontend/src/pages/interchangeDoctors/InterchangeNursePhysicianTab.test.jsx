import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import InterchangeNursePhysicianTab from "./InterchangeNursePhysicianTab";
import { useInterchangeNursePhysicianPage } from "./useInterchangeNursePhysicianPage";

vi.mock("./useInterchangeNursePhysicianPage", () => ({
  useInterchangeNursePhysicianPage: vi.fn(),
}));

const nurse = {
  code: "10",
  name: "Ana Enfermeira",
  username: "ana",
  role: "Enfermagem",
};
const availablePhysician = {
  code: "20",
  name: "Dra. Carla",
  username: "carla",
  role: "Médica",
  active: false,
};

function createPage(overrides = {}) {
  return {
    nurseFilter: "",
    doctorFilter: "",
    activeFilter: "all",
    hasActiveFilters: false,
    clearFilters: vi.fn(),
    setNurseFilter: vi.fn(),
    setDoctorFilter: vi.fn(),
    setActiveFilter: vi.fn(),
    filterPreferenceLoadError: "",
    filterPreferenceSaveError: "",
    filterPreferenceSaving: false,
    retryFilterLoad: vi.fn(),
    retryFilterSave: vi.fn(),
    error: "",
    feedback: "",
    loadLinks: vi.fn(),
    loading: false,
    visibleNurses: [],
    busyNurseSequences: [],
    updateLink: vi.fn(),
    ...overrides,
  };
}

function renderTab({
  page = createPage(),
  teamMembers = [],
  teamLoading = false,
  teamError = "",
} = {}) {
  useInterchangeNursePhysicianPage.mockReturnValue(page);
  const onRetryTeam = vi.fn();
  const rendered = render(
    <InterchangeNursePhysicianTab
      teamMembers={teamMembers}
      teamLoading={teamLoading}
      teamError={teamError}
      onRetryTeam={onRetryTeam}
    />,
  );
  return { page, onRetryTeam, ...rendered };
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe("InterchangeNursePhysicianTab", () => {
  it("aplica e limpa filtros e apresenta o estado das preferências", () => {
    const page = createPage({
      nurseFilter: "Ana",
      doctorFilter: "Carla",
      activeFilter: "active",
      hasActiveFilters: true,
      filterPreferenceLoadError: "sessão expirada",
      filterPreferenceSaveError: "sem conexão",
      filterPreferenceSaving: true,
    });
    renderTab({ page });

    fireEvent.change(screen.getByRole("searchbox", { name: "Enfermeiro" }), {
      target: { value: "Bia" },
    });
    fireEvent.change(screen.getByRole("searchbox", { name: "Médico vinculado" }), {
      target: { value: "Dora" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Filtrar por habilitação do vínculo" }), {
      target: { value: "inactive" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));

    expect(page.setNurseFilter).toHaveBeenCalledWith("Bia");
    expect(page.setDoctorFilter).toHaveBeenCalledWith("Dora");
    expect(page.setActiveFilter).toHaveBeenCalledWith("inactive");
    expect(page.clearFilters).toHaveBeenCalledOnce();
    expect(screen.getByText(/restaurar os filtros salvos: sessão expirada/)).toBeVisible();
    expect(screen.getByText(/salvar os filtros: sem conexão/)).toBeVisible();
    expect(screen.getByText("Salvando filtros…")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Tentar restaurar" }));
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(page.retryFilterLoad).toHaveBeenCalledOnce();
    expect(page.retryFilterSave).toHaveBeenCalledOnce();
  });

  it("mostra o carregamento enquanto a equipe ou os vínculos estão sendo carregados", () => {
    renderTab({ teamLoading: true, teamError: "Falha ao carregar equipe." });

    expect(screen.getByRole("status")).toHaveTextContent("Carregando equipe e vínculos...");
    expect(screen.getByRole("alert")).toHaveTextContent("Falha ao carregar equipe.");
    expect(
      screen.getByRole("button", { name: "Tentar carregar a equipe novamente" }),
    ).toBeDisabled();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("permite repetir o carregamento da equipe e dos vínculos após falhas", () => {
    const page = createPage({ loading: true, error: "Falha nos vínculos." });
    const { onRetryTeam } = renderTab({ page, teamError: "Equipe indisponível." });

    fireEvent.click(screen.getByRole("button", { name: "Tentar carregar a equipe novamente" }));
    fireEvent.click(screen.getByRole("button", { name: "Tentar carregar os vínculos novamente" }));

    expect(onRetryTeam).toHaveBeenCalledOnce();
    expect(page.loadLinks).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toHaveTextContent("Carregando equipe e vínculos...");
  });

  it("mostra os erros e o retorno de uma atualização", () => {
    const page = createPage({
      error: "Falha ao salvar vínculo.",
      feedback: "Vínculo atualizado.",
      visibleNurses: [
        {
          nurse,
          doctor: undefined,
          link: { doctorMemberSequence: null, doctorName: null, active: false },
        },
      ],
    });
    renderTab({ page, teamMembers: [nurse] });

    expect(screen.getByRole("alert")).toHaveTextContent("Falha ao salvar vínculo.");
    expect(screen.getByRole("status")).toHaveTextContent("Vínculo atualizado.");
    expect(
      within(screen.getByRole("combobox", { name: "Médico par de Ana Enfermeira" })).getByRole(
        "option",
        { name: "Nenhum usuário com papel Médica" },
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Habilitar vínculo de Ana Enfermeira" }),
    ).toBeDisabled();
  });

  it("diferencia lista sem enfermeiros de busca sem resultados", () => {
    const { unmount } = renderTab();
    expect(
      screen.getByText("Nenhum usuário com papel Enfermagem foi encontrado na aba Funções."),
    ).toBeVisible();

    unmount();
    renderTab({
      teamMembers: [nurse],
      page: createPage({ nurseFilter: "ninguém", hasActiveFilters: true }),
    });
    expect(screen.getByText("Nenhum enfermeiro corresponde aos filtros.")).toBeVisible();
  });

  it("exibe médico disponível, indicação de inativo e atualiza o vínculo ao selecioná-lo", () => {
    const page = createPage({
      visibleNurses: [
        {
          nurse,
          doctor: undefined,
          link: { doctorMemberSequence: null, doctorName: null, active: false },
        },
      ],
    });
    renderTab({ page, teamMembers: [nurse, availablePhysician] });

    const physicianSelect = screen.getByRole("combobox", { name: "Médico par de Ana Enfermeira" });
    expect(
      within(physicianSelect).getByRole("option", {
        name: /Dra\. Carla.*desabilitado na aba Funções/,
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("checkbox", { name: "Habilitar vínculo de Ana Enfermeira" }),
    ).toBeDisabled();

    fireEvent.change(physicianSelect, { target: { value: "20" } });
    expect(page.updateLink).toHaveBeenCalledWith(nurse, "20", false);
  });

  it("preserva e permite desabilitar um vínculo cujo médico saiu da equipe", () => {
    const page = createPage({
      visibleNurses: [
        {
          nurse,
          doctor: undefined,
          link: {
            doctorMemberSequence: "99",
            doctorName: "Dra. Antiga",
            active: true,
          },
        },
      ],
    });
    renderTab({ page, teamMembers: [nurse] });

    const physicianSelect = screen.getByRole("combobox", { name: "Médico par de Ana Enfermeira" });
    expect(
      within(physicianSelect).getByRole("option", { name: "Dra. Antiga (indisponível)" }),
    ).toBeVisible();
    const activeCheckbox = screen.getByRole("checkbox", {
      name: "Habilitar vínculo de Ana Enfermeira",
    });
    expect(activeCheckbox).toBeChecked();
    expect(activeCheckbox).toBeEnabled();

    fireEvent.click(activeCheckbox);
    expect(page.updateLink).toHaveBeenCalledWith(nurse, "", false);
  });

  it("desabilita os controles da linha enquanto salva e mostra o carregamento da equipe", () => {
    const page = createPage({
      busyNurseSequences: ["10"],
      visibleNurses: [
        {
          nurse,
          doctor: availablePhysician,
          link: { doctorMemberSequence: "20", doctorName: availablePhysician.name, active: true },
        },
      ],
    });
    const { rerender } = renderTab({ page, teamMembers: [nurse, availablePhysician] });
    expect(screen.getByRole("combobox", { name: "Médico par de Ana Enfermeira" })).toBeDisabled();
    expect(
      screen.getByRole("checkbox", { name: "Habilitar vínculo de Ana Enfermeira" }),
    ).toBeDisabled();

    rerender(
      <InterchangeNursePhysicianTab
        teamMembers={[nurse, availablePhysician]}
        teamLoading
        teamError=""
        onRetryTeam={vi.fn()}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Carregando equipe e vínculos...");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
