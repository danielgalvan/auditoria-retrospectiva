import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getUserAuditorCatalog,
  setUserAuditorRoles,
} from "../../services/admin/profiles/userAuditorsService";
import UsersAndTeamPage from "./UsersAndTeamPage";

const mocks = vi.hoisted(() => ({
  clearUserAuditorRoles: vi.fn(),
  getUserAuditorCatalog: vi.fn(),
  setUserAuditorRoles: vi.fn(),
  getInterchangeDoctorCatalog: vi.fn(),
}));

vi.mock("../../services/admin/profiles/userAuditorsService", () => ({
  clearUserAuditorRoles: mocks.clearUserAuditorRoles,
  getUserAuditorCatalog: mocks.getUserAuditorCatalog,
  setUserAuditorRoles: mocks.setUserAuditorRoles,
}));

vi.mock("../../services/interchange/doctors/interchangeDoctorsService", () => ({
  getInterchangeDoctorCatalog: mocks.getInterchangeDoctorCatalog,
  getInterchangeNursePhysicianLinks: vi.fn(),
  setInterchangeNursePhysicianLink: vi.fn(),
}));

vi.mock("../interchangeDoctors/InterchangeNursePhysicianTab", () => ({
  default: ({ teamMembers }) => <p>Vínculos para {teamMembers.length} membros</p>,
}));

const users = [
  { username: "T3590", name: "Ana Usuária", role: "G", eligible: true },
  { username: "u2", name: "Pessoa sem equipe", role: null, eligible: true },
];

const teamMembers = [
  {
    code: "51",
    username: "t3590",
    name: "Ana Usuária",
    role: "Enfermagem",
    tasyStatus: "A",
    active: true,
  },
  {
    code: "60",
    username: "team2",
    name: "Médica sem acesso",
    role: "Médica",
    tasyStatus: "I",
    active: false,
  },
  {
    code: "61",
    username: "team3",
    name: "Zelador de equipe",
    role: "Médica",
    tasyStatus: "A",
    active: true,
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUserAuditorCatalog.mockResolvedValue(users);
  mocks.getInterchangeDoctorCatalog.mockResolvedValue(teamMembers);
  mocks.setUserAuditorRoles.mockResolvedValue({ updatedCount: 2 });
  mocks.clearUserAuditorRoles.mockResolvedValue({ deletedCount: 1 });
});

afterEach(cleanup);

describe("UsersAndTeamPage", () => {
  it("combina usuários pelo login e apresenta uma única atribuição de papel", async () => {
    render(<UsersAndTeamPage />);

    const mergedRow = await screen.findByRole("row", { name: /Ana Usuária T3590/ });
    expect(within(mergedRow).getByRole("cell", { name: "Gestão" })).toBeInTheDocument();
    expect(screen.getAllByRole("row", { name: /Ana Usuária/ })).toHaveLength(1);
    expect(within(mergedRow).getByText("Grupo: vinculado")).toBeInTheDocument();
    const teamOnlyRow = screen.getByRole("row", { name: /Médica sem acesso/ });
    expect(within(teamOnlyRow).getByText("Função 1284: pendente")).toBeInTheDocument();
    expect(within(teamOnlyRow).getByText("Grupo: sem vínculo")).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Situação no Tasy" })).toBeNull();
  });

  it("filtra corretamente função e vínculo do Tasy e permite limpar o filtro", async () => {
    render(<UsersAndTeamPage />);
    const tasyFilter = await screen.findByRole("combobox", { name: "Filtrar vínculos no Tasy" });

    const expectedRows = [
      ["both", "Ana Usuária"],
      ["function", "Pessoa sem equipe"],
      ["team", "Zelador de equipe"],
      ["none", "Médica sem acesso"],
    ];

    for (const [filter, expectedName] of expectedRows) {
      fireEvent.change(tasyFilter, { target: { value: filter } });
      expect(screen.getAllByRole("row")).toHaveLength(2);
      expect(screen.getByRole("row", { name: new RegExp(expectedName) })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Limpar filtro de vínculo Tasy" })).toBeVisible();
    }

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtro de vínculo Tasy" }));
    expect(tasyFilter).toHaveValue("all");
    expect(screen.getAllByRole("row")).toHaveLength(5);
    expect(screen.queryByRole("button", { name: "Limpar filtro de vínculo Tasy" })).toBeNull();

    const roleFilter = screen.getByRole("combobox", { name: "Filtrar por papel" });
    fireEvent.change(roleFilter, { target: { value: "none" } });
    expect(screen.getAllByRole("row")).toHaveLength(4);
    expect(screen.getByRole("row", { name: /Pessoa sem equipe/ })).toBeInTheDocument();
    fireEvent.change(roleFilter, { target: { value: "G" } });
    expect(screen.getAllByRole("row")).toHaveLength(2);
    expect(screen.getByRole("row", { name: /Ana Usuária T3590/ })).toBeInTheDocument();
  });

  it("seleciona todas as linhas, mantém o estado parcial e desmarca o conjunto", async () => {
    render(<UsersAndTeamPage />);
    await screen.findByRole("row", { name: /Ana Usuária T3590/ });
    const selectAll = screen.getByRole("checkbox", {
      name: "Selecionar todos os usuários filtrados",
    });

    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Ana Usuária (T3590)" }));
    expect(selectAll).toHaveProperty("indeterminate", true);

    fireEvent.click(selectAll);
    expect(selectAll).toBeChecked();
    expect(screen.getByRole("toolbar", { name: "Ações em lote" })).toHaveTextContent(
      "4selecionados",
    );

    fireEvent.click(selectAll);
    expect(selectAll).not.toBeChecked();
    expect(screen.getByRole("toolbar", { name: "Ações em lote" })).toHaveTextContent(
      "0selecionados",
    );
  });

  it("aplica um único papel às pessoas selecionadas da união dos catálogos", async () => {
    render(<UsersAndTeamPage />);
    await screen.findByText("Médica sem acesso");

    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Ana Usuária (T3590)" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Zelador de equipe (team3)" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Papel para os selecionados" }), {
      target: { value: "M" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar papel" }));

    await waitFor(() => expect(setUserAuditorRoles).toHaveBeenCalledWith(["T3590", "team3"], "M"));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Papel “Médica” aplicado a 2 usuário(s).",
    );
  });

  it("não exibe habilitação separada para o relatório de intercâmbio", async () => {
    render(<UsersAndTeamPage />);
    await screen.findByText("Médica sem acesso");

    expect(screen.queryByRole("columnheader", { name: "Relatório de intercâmbio" })).toBeNull();
    expect(
      screen.queryByRole("checkbox", {
        name: /Disponibilizar .* no relatório de intercâmbio/,
      }),
    ).toBeNull();
    expect(getUserAuditorCatalog).toHaveBeenCalledTimes(1);
  });

  it("abre os vínculos enfermeiro-médico dentro do mesmo cadastro", async () => {
    render(<UsersAndTeamPage />);
    await screen.findByText("Ana Usuária");

    fireEvent.click(screen.getByRole("tab", { name: "Enfermeiro x Médico" }));

    expect(await screen.findByText("Vínculos para 3 membros")).toBeVisible();
    expect(screen.getByRole("tab", { name: "Usuários e equipe" })).toHaveAttribute(
      "aria-selected",
      "false",
    );
  });

  it("navega pelas abas com as teclas direcionais, Home e End", async () => {
    render(<UsersAndTeamPage />);
    const peopleTab = await screen.findByRole("tab", { name: "Usuários e equipe" });
    const linksTab = screen.getByRole("tab", { name: "Enfermeiro x Médico" });

    fireEvent.keyDown(peopleTab, { key: "ArrowRight" });
    expect(linksTab).toHaveAttribute("aria-selected", "true");
    expect(linksTab).toHaveFocus();
    expect(screen.getByText("Vínculos para 3 membros")).toBeVisible();

    fireEvent.keyDown(linksTab, { key: "Home" });
    expect(peopleTab).toHaveAttribute("aria-selected", "true");
    expect(peopleTab).toHaveFocus();

    fireEvent.keyDown(peopleTab, { key: "End" });
    expect(linksTab).toHaveAttribute("aria-selected", "true");
    expect(linksTab).toHaveFocus();

    fireEvent.keyDown(linksTab, { key: "ArrowLeft" });
    expect(peopleTab).toHaveAttribute("aria-selected", "true");
    expect(peopleTab).toHaveFocus();

    fireEvent.click(peopleTab);
    fireEvent.click(linksTab);
    fireEvent.keyDown(linksTab, { key: "ArrowUp" });
    expect(peopleTab).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(peopleTab, { key: "x" });
    expect(peopleTab).toHaveAttribute("aria-selected", "true");
  });

  it("diferencia lista vazia de nenhum resultado para os filtros", async () => {
    mocks.getUserAuditorCatalog.mockResolvedValue([]);
    mocks.getInterchangeDoctorCatalog.mockResolvedValue([]);
    render(<UsersAndTeamPage />);

    expect(await screen.findByText("Nenhum usuário elegível foi encontrado.")).toBeVisible();

    cleanup();
    mocks.getUserAuditorCatalog.mockResolvedValue(users);
    mocks.getInterchangeDoctorCatalog.mockResolvedValue(teamMembers);
    render(<UsersAndTeamPage />);
    await screen.findByRole("row", { name: /Ana Usuária T3590/ });

    fireEvent.change(screen.getByRole("searchbox", { name: "Nome ou usuário" }), {
      target: { value: "não existe" },
    });
    expect(screen.getByText("Nenhum usuário corresponde aos filtros informados.")).toBeVisible();
  });
});
