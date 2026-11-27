import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getConfiguredGroupClassifications,
  getGroupsForClassification,
  resetGroupRoles,
  setGroupRole,
  setGroupRoles,
} from "../../../services/admin/groups/groupClassificationsService";
import {
  getCatalogFilterPreference,
  saveCatalogFilterPreference,
} from "../../../services/admin/catalogs/catalogFilterPreferencesService";
import GroupAuditorsPage from "./GroupAuditorsPage";

vi.mock("../../../services/admin/groups/groupClassificationsService", () => ({
  getConfiguredGroupClassifications: vi.fn(),
  getGroupsForClassification: vi.fn(),
  resetGroupRoles: vi.fn(),
  setGroupRole: vi.fn(),
  setGroupRoles: vi.fn(),
}));

vi.mock("../../../services/admin/catalogs/catalogFilterPreferencesService", () => ({
  getCatalogFilterPreference: vi.fn(),
  saveCatalogFilterPreference: vi.fn(),
}));

const groups = [
  {
    sequence: 1,
    name: "Grupo sem papel",
    configurationSequence: null,
    role: null,
    configured: false,
  },
  {
    sequence: 2,
    name: "Grupo configurado",
    configurationSequence: 902,
    role: "G",
    roleName: "Gestor",
    configured: true,
  },
  {
    sequence: 3,
    name: "Grupo inativo",
    configurationSequence: 903,
    role: "E",
    roleName: "Enfermeiro",
    configured: false,
  },
];

function ClassificationNavigation({ sequence }) {
  const navigate = useNavigate();

  return (
    <button type="button" onClick={() => navigate(`/cadastros/grupos/${sequence}`)}>
      Abrir classificação {sequence}
    </button>
  );
}

function renderPage({ classificationSequence = "10", navigateTo } = {}) {
  return render(
    <MemoryRouter initialEntries={[`/cadastros/grupos/${classificationSequence}`]}>
      {navigateTo && <ClassificationNavigation sequence={navigateTo} />}
      <Routes>
        <Route path="/cadastros/grupos/:classificationSequence" element={<GroupAuditorsPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function waitForGroups() {
  await screen.findByText("Grupo sem papel");
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  getGroupsForClassification.mockResolvedValue(groups);
  getConfiguredGroupClassifications.mockResolvedValue([
    { classificationSequence: 10, description: "Classificação Clínica" },
  ]);
  setGroupRole.mockResolvedValue({ configured: true });
  setGroupRoles.mockResolvedValue({ updatedCount: 2 });
  resetGroupRoles.mockResolvedValue({ updatedCount: 1 });
  getCatalogFilterPreference.mockResolvedValue({ found: false, filters: null });
  saveCatalogFilterPreference.mockResolvedValue({ saved: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("GroupAuditorsPage", () => {
  it("lista os grupos e apresenta o papel e a situação atuais", async () => {
    renderPage();
    await waitForGroups();

    expect(getGroupsForClassification).toHaveBeenCalledWith("10");
    expect(getConfiguredGroupClassifications).toHaveBeenCalledOnce();
    expect(screen.getByRole("heading", { name: "Classificação Clínica" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "← Voltar" })).toHaveAttribute(
      "href",
      "/cadastros/grupos",
    );
    expect(
      within(screen.getByText("Grupo sem papel").closest("tr")).getByText("Não configurado"),
    ).toBeInTheDocument();
    expect(screen.getByText("Configurado")).toBeInTheDocument();
    expect(screen.getByText("Inativo")).toBeInTheDocument();
    expect(
      within(screen.getByText("Grupo configurado").closest("tr")).getByText("Gestão"),
    ).toBeInTheDocument();
    expect(
      within(screen.getByText("Grupo inativo").closest("tr")).getByText("Enfermagem"),
    ).toBeInTheDocument();
    const roleSelect = screen.getByRole("combobox", {
      name: "Papel para os grupos selecionados",
    });
    expect(
      screen.getByRole("checkbox", { name: "Selecionar todos os grupos filtrados" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Selecionar Grupo configurado" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: "Papel de Grupo configurado" }),
    ).not.toBeInTheDocument();
    expect(within(roleSelect).getByRole("option", { name: "Gestão" })).toBeInTheDocument();
    expect(within(roleSelect).getByRole("option", { name: "Enfermagem" })).toBeInTheDocument();
    expect(within(roleSelect).getByRole("option", { name: "Médica" })).toBeInTheDocument();
  });

  it("usa o nome da classificação no cabeçalho superior", async () => {
    getConfiguredGroupClassifications.mockResolvedValueOnce([
      { classificationSequence: 10, description: "ACM" },
    ]);

    renderPage();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Classificação ACM" }),
    ).toBeInTheDocument();
  });

  it("aplica papel pelo cabeçalho ao grupo selecionado", async () => {
    renderPage();
    await waitForGroups();

    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Grupo sem papel" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Papel para os grupos selecionados" }), {
      target: { value: "M" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar aos selecionados" }));

    await waitFor(() => expect(setGroupRoles).toHaveBeenCalledWith("10", [1], "M"));
  });

  it("seleciona linhas pelos checkboxes sem controles de papel por linha", async () => {
    renderPage();
    await waitForGroups();

    const groupRow = screen.getByText("Grupo sem papel").closest("tr");
    expect(groupRow).toHaveAttribute("aria-selected", "false");
    expect(groupRow.querySelectorAll("input, select, button")).toHaveLength(1);
    expect(groupRow.querySelector("input")).toHaveAttribute("type", "checkbox");
    expect(groupRow.querySelector("select")).toBeNull();

    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Grupo sem papel" }));
    expect(groupRow).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("checkbox", { name: "Selecionar Grupo sem papel" })).toBeChecked();

    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Grupo sem papel" }));
    expect(groupRow).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("checkbox", { name: "Selecionar Grupo sem papel" })).not.toBeChecked();
  });

  it("seleciona ou limpa todos os grupos filtrados pelo checkbox do cabeçalho", async () => {
    renderPage();
    await waitForGroups();

    const selectAllCheckbox = screen.getByRole("checkbox", {
      name: "Selecionar todos os grupos filtrados",
    });
    fireEvent.click(selectAllCheckbox);
    expect(selectAllCheckbox).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Selecionar Grupo sem papel" })).toBeChecked();

    fireEvent.click(selectAllCheckbox);
    expect(selectAllCheckbox).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Selecionar Grupo sem papel" })).not.toBeChecked();
  });

  it("aplica o mesmo papel aos grupos selecionados em páginas diferentes", async () => {
    const manyGroups = Array.from({ length: 12 }, (_, index) => ({
      sequence: index + 1,
      name: `Grupo ${index + 1}`,
      configurationSequence: null,
      role: null,
      configured: false,
    }));
    getGroupsForClassification.mockResolvedValue(manyGroups);
    setGroupRoles.mockResolvedValue({ updatedCount: 2 });

    renderPage();
    await screen.findByText("Grupo 1");

    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Grupo 1" }));
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Grupo 11" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Papel para os grupos selecionados" }), {
      target: { value: "E" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar aos selecionados" }));

    await waitFor(() => expect(setGroupRoles).toHaveBeenCalledWith("10", [1, 11], "E"));
    expect(await screen.findByText("Papel “Enfermagem” aplicado a 2 grupos.")).toBeInTheDocument();
  });

  it("seleciona todos os resultados filtrados mesmo quando estão em outras páginas", async () => {
    const manyGroups = Array.from({ length: 12 }, (_, index) => ({
      sequence: index + 1,
      name: `Grupo ${index + 1}`,
      configurationSequence: null,
      role: null,
      configured: false,
    }));
    getGroupsForClassification.mockResolvedValue(manyGroups);

    renderPage();
    await screen.findByText("Grupo 1");

    const selectAllCheckbox = screen.getByRole("checkbox", {
      name: "Selecionar todos os grupos filtrados",
    });
    fireEvent.click(selectAllCheckbox);
    expect(selectAllCheckbox).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    expect(screen.getByRole("checkbox", { name: "Selecionar Grupo 12" })).toBeChecked();
    expect(
      screen.queryByRole("button", { name: "Selecionar todos os resultados" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Limpar seleção" })).not.toBeInTheDocument();
    expect(screen.queryByText("12 grupos selecionados")).not.toBeInTheDocument();

    fireEvent.click(selectAllCheckbox);
    expect(screen.getByRole("checkbox", { name: "Selecionar Grupo 12" })).not.toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "1" }));
    expect(screen.getByRole("checkbox", { name: "Selecionar Grupo 1" })).not.toBeChecked();
  });

  it("inativa uma regra ativa e reativa uma regra inativa preservando o papel", async () => {
    renderPage();
    await waitForGroups();

    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Grupo configurado" }));
    fireEvent.click(screen.getByRole("button", { name: "Inativar" }));
    await waitFor(() => expect(setGroupRole).toHaveBeenCalledWith("10", 2, "G", false));

    fireEvent.change(screen.getByRole("searchbox", { name: "Filtrar grupos" }), {
      target: { value: "Grupo inativo" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Grupo inativo" }));
    fireEvent.click(screen.getByRole("button", { name: "Reativar" }));
    await waitFor(() => expect(setGroupRole).toHaveBeenCalledWith("10", 3, "E", true));
  });

  it("retorna o papel selecionado para não configurado sem remover o grupo do Tasy", async () => {
    renderPage();
    await waitForGroups();

    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Grupo inativo" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Papel para os grupos selecionados" }), {
      target: { value: "__unconfigured" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar aos selecionados" }));

    await waitFor(() => expect(resetGroupRoles).toHaveBeenCalledWith("10", [3]));
    expect(await screen.findByText("1 grupo voltou para Não configurado.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("filtra grupos por nome ou código", async () => {
    renderPage();
    await waitForGroups();

    fireEvent.change(screen.getByRole("searchbox", { name: "Filtrar grupos" }), {
      target: { value: "2" },
    });

    expect(screen.getByText("Grupo configurado")).toBeInTheDocument();
    expect(screen.queryByText("Grupo sem papel")).not.toBeInTheDocument();
  });

  it("filtra regras ativas, inativas ou todos os grupos", async () => {
    renderPage();
    await waitForGroups();

    const statusFilter = screen.getByRole("combobox", {
      name: "Filtrar grupos por situação",
    });
    fireEvent.change(statusFilter, { target: { value: "active" } });
    expect(screen.getByText("Grupo configurado")).toBeInTheDocument();
    expect(screen.queryByText("Grupo sem papel")).not.toBeInTheDocument();

    fireEvent.change(statusFilter, { target: { value: "unconfigured" } });
    expect(screen.getByText("Grupo sem papel")).toBeInTheDocument();
    expect(screen.queryByText("Grupo configurado")).not.toBeInTheDocument();
    expect(screen.queryByText("Grupo inativo")).not.toBeInTheDocument();

    fireEvent.change(statusFilter, { target: { value: "inactive" } });
    expect(screen.getByText("Grupo inativo")).toBeInTheDocument();
    expect(screen.queryByText("Grupo sem papel")).not.toBeInTheDocument();

    fireEvent.change(statusFilter, { target: { value: "all" } });
    expect(screen.getByText("Grupo sem papel")).toBeInTheDocument();
  });

  it("filtra grupos por papel ou por ausência de papel", async () => {
    getGroupsForClassification.mockResolvedValue([
      ...groups,
      {
        sequence: 4,
        name: "Grupo médico",
        configurationSequence: 904,
        role: "M",
        roleName: "Médico",
        configured: true,
      },
    ]);

    renderPage();
    await waitForGroups();

    const roleFilter = screen.getByRole("combobox", { name: "Filtrar grupos por papel" });
    expect(within(roleFilter).getByRole("option", { name: "Todos" })).toBeInTheDocument();
    expect(within(roleFilter).getByRole("option", { name: "Sem papel" })).toBeInTheDocument();
    expect(within(roleFilter).getByRole("option", { name: "Gestão" })).toBeInTheDocument();
    expect(within(roleFilter).getByRole("option", { name: "Enfermagem" })).toBeInTheDocument();
    expect(within(roleFilter).getByRole("option", { name: "Médica" })).toBeInTheDocument();

    fireEvent.change(roleFilter, { target: { value: "G" } });
    expect(screen.getByText("Grupo configurado")).toBeInTheDocument();
    expect(screen.queryByText("Grupo inativo")).not.toBeInTheDocument();

    fireEvent.change(roleFilter, { target: { value: "E" } });
    expect(screen.getByText("Grupo inativo")).toBeInTheDocument();
    expect(screen.queryByText("Grupo configurado")).not.toBeInTheDocument();

    fireEvent.change(roleFilter, { target: { value: "M" } });
    expect(screen.getByText("Grupo médico")).toBeInTheDocument();
    expect(screen.queryByText("Grupo inativo")).not.toBeInTheDocument();

    fireEvent.change(roleFilter, { target: { value: "none" } });
    expect(screen.getByText("Grupo sem papel")).toBeInTheDocument();
    expect(screen.queryByText("Grupo médico")).not.toBeInTheDocument();
  });

  it("restaura e salva filtros isolados pela classificação", async () => {
    getConfiguredGroupClassifications.mockResolvedValue([
      { classificationSequence: 10, description: "Classificação Clínica" },
      { classificationSequence: 20, description: "Classificação Hospitalar" },
    ]);
    getCatalogFilterPreference.mockImplementation(async (_context, sequence) =>
      String(sequence) === "10"
        ? {
            found: true,
            filters: { filter: "configurado", statusFilter: "active", roleFilter: "G" },
          }
        : {
            found: true,
            filters: { filter: "sem papel", statusFilter: "unconfigured", roleFilter: "none" },
          },
    );

    renderPage({ navigateTo: "20" });

    const searchFilter = await screen.findByRole("searchbox", { name: "Filtrar grupos" });
    await waitFor(() => expect(searchFilter).toHaveValue("configurado"));
    expect(screen.getByRole("combobox", { name: "Filtrar grupos por situação" })).toHaveValue(
      "active",
    );
    expect(screen.getByRole("combobox", { name: "Filtrar grupos por papel" })).toHaveValue("G");
    expect(screen.getByText("Grupo configurado")).toBeInTheDocument();
    expect(screen.queryByText("Grupo sem papel")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Abrir classificação 20" }));

    await waitFor(() => expect(searchFilter).toHaveValue("sem papel"));
    expect(screen.getByRole("heading", { name: "Classificação Hospitalar" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Filtrar grupos por situação" })).toHaveValue(
      "unconfigured",
    );
    expect(screen.getByRole("combobox", { name: "Filtrar grupos por papel" })).toHaveValue("none");
    expect(screen.getByText("Grupo sem papel")).toBeInTheDocument();
    expect(screen.queryByText("Grupo configurado")).not.toBeInTheDocument();
    expect(getCatalogFilterPreference).toHaveBeenCalledWith("groups", "10");
    await waitFor(() => expect(getCatalogFilterPreference).toHaveBeenCalledWith("groups", "20"));

    vi.useFakeTimers();
    fireEvent.change(screen.getByRole("combobox", { name: "Filtrar grupos por papel" }), {
      target: { value: "M" },
    });
    await act(async () => vi.advanceTimersByTimeAsync(500));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(saveCatalogFilterPreference).toHaveBeenCalledWith(
      "groups",
      { filter: "sem papel", statusFilter: "unconfigured", roleFilter: "M" },
      "20",
    );
    expect(saveCatalogFilterPreference).not.toHaveBeenCalledWith("groups", expect.anything(), "10");
  });
});
