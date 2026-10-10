import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getInterchangeDoctorCatalog,
  getInterchangeNursePhysicianLinks,
  setInterchangeDoctorActive,
  setInterchangeDoctorRoles,
  setInterchangeNursePhysicianLink,
} from "../../services/interchange/doctors/interchangeDoctorsService";
import {
  getCatalogFilterPreference,
  saveCatalogFilterPreference,
} from "../../services/admin/catalogs/catalogFilterPreferencesService";
import InterchangeDoctorsPage from "./InterchangeDoctorsPage";

vi.mock("../../services/interchange/doctors/interchangeDoctorsService", () => ({
  getInterchangeDoctorCatalog: vi.fn(),
  getInterchangeNursePhysicianLinks: vi.fn(),
  setInterchangeDoctorActive: vi.fn(),
  setInterchangeDoctorRoles: vi.fn(),
  setInterchangeNursePhysicianLink: vi.fn(),
}));

vi.mock("../../services/admin/catalogs/catalogFilterPreferencesService", () => ({
  getCatalogFilterPreference: vi.fn(),
  saveCatalogFilterPreference: vi.fn(),
}));

const doctors = [
  {
    code: "370",
    name: "Deverson Carachenski do Carmo",
    username: "deverson.carmo",
    role: "Gestão",
    tasyStatus: "A",
    active: true,
  },
  {
    code: "289",
    name: "Diogo Gumz Korz",
    username: "diogo.korz",
    role: "Enfermagem",
    tasyStatus: "I",
    active: false,
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  getCatalogFilterPreference.mockResolvedValue({ found: false, filters: null });
  saveCatalogFilterPreference.mockResolvedValue({ saved: true });
  getInterchangeDoctorCatalog.mockResolvedValue(doctors);
  setInterchangeDoctorActive.mockResolvedValue({});
  setInterchangeDoctorRoles.mockResolvedValue({ updatedCount: 2 });
  getInterchangeNursePhysicianLinks.mockResolvedValue([]);
  setInterchangeNursePhysicianLink.mockResolvedValue({});
});

afterEach(() => cleanup());

describe("InterchangeDoctorsPage", () => {
  it("carrega o catálogo e apresenta situação Tasy e habilitação", async () => {
    render(<InterchangeDoctorsPage />);

    expect(await screen.findByText(doctors[0].name)).toBeVisible();
    expect(screen.getByText(doctors[0].username)).toBeVisible();
    const doctorRow = screen.getByRole("row", { name: new RegExp(doctors[0].name) });
    expect(within(doctorRow).getByRole("cell", { name: doctors[0].role })).toBeVisible();
    expect(screen.queryByText(doctors[0].code)).not.toBeInTheDocument();
    expect(within(doctorRow).getByRole("cell", { name: "Ativo" })).toBeVisible();
    const inactiveDoctorRow = screen.getByRole("row", { name: new RegExp(doctors[1].name) });
    expect(within(inactiveDoctorRow).getByRole("cell", { name: "Inativo" })).toBeVisible();
    expect(
      screen.getByRole("checkbox", { name: `Disponibilizar ${doctors[0].name} no relatório` }),
    ).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: `Disponibilizar ${doctors[1].name} no relatório` }),
    ).not.toBeChecked();
  });

  it("filtra pelo usuário", async () => {
    render(<InterchangeDoctorsPage />);
    await screen.findByText(doctors[0].name);

    fireEvent.change(screen.getByRole("searchbox", { name: "Usuário" }), {
      target: { value: "diogo.korz" },
    });

    expect(screen.getByText(doctors[1].name)).toBeVisible();
    expect(screen.queryByText(doctors[0].name)).not.toBeInTheDocument();
  });

  it("combina filtros de papel, situação e habilitação e permite limpar todos", async () => {
    const doctorWithoutRoleOrStatus = {
      code: "612",
      name: "Pessoa sem papel ou situação",
      username: "sem.papel",
      role: null,
      tasyStatus: null,
      active: false,
    };
    getInterchangeDoctorCatalog.mockResolvedValueOnce([...doctors, doctorWithoutRoleOrStatus]);
    render(<InterchangeDoctorsPage />);
    await screen.findByText(doctorWithoutRoleOrStatus.name);

    fireEvent.change(screen.getByRole("combobox", { name: "Filtrar por papel" }), {
      target: { value: "none" },
    });
    expect(screen.getByText(doctorWithoutRoleOrStatus.name)).toBeVisible();
    expect(screen.queryByText(doctors[0].name)).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole("combobox", { name: "Filtrar por situação no Tasy" }), {
      target: { value: "other" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Filtrar por habilitação" }), {
      target: { value: "inactive" },
    });
    const doctorRow = screen.getByRole("row", { name: new RegExp(doctorWithoutRoleOrStatus.name) });
    expect(within(doctorRow).getAllByRole("cell", { name: "—" })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Limpar filtros" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));

    expect(screen.getByText(doctors[0].name)).toBeVisible();
    expect(screen.getByText(doctors[1].name)).toBeVisible();
    expect(screen.getByRole("button", { name: "Limpar filtros" })).toBeDisabled();
  });

  it("navega pelas subabas com as teclas direcionais, Home e End", async () => {
    render(<InterchangeDoctorsPage />);
    const functionsTab = screen.getByRole("tab", { name: "Funções" });
    const nursePhysicianTab = screen.getByRole("tab", { name: "Enfermeiro x Médico" });

    fireEvent.keyDown(functionsTab, { key: "ArrowRight" });
    expect(nursePhysicianTab).toHaveAttribute("aria-selected", "true");
    expect(nursePhysicianTab).toHaveFocus();

    fireEvent.keyDown(nursePhysicianTab, { key: "ArrowDown" });
    expect(functionsTab).toHaveAttribute("aria-selected", "true");
    expect(functionsTab).toHaveFocus();

    fireEvent.keyDown(functionsTab, { key: "End" });
    expect(nursePhysicianTab).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(nursePhysicianTab, { key: "Home" });
    expect(functionsTab).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(functionsTab, { key: "ArrowUp" });
    expect(nursePhysicianTab).toHaveAttribute("aria-selected", "true");

    const unhandledKey = fireEvent.keyDown(nursePhysicianTab, { key: "Enter" });
    expect(unhandledKey).toBe(true);
    expect(nursePhysicianTab).toHaveAttribute("aria-selected", "true");
  });

  it("aplica um único papel a vários usuários selecionados", async () => {
    render(<InterchangeDoctorsPage />);
    await screen.findByText(doctors[0].name);

    fireEvent.click(screen.getByRole("checkbox", { name: `Selecionar ${doctors[0].name}` }));
    fireEvent.click(screen.getByRole("checkbox", { name: `Selecionar ${doctors[1].name}` }));
    fireEvent.change(
      screen.getByRole("combobox", { name: "Papel para os usuários selecionados" }),
      {
        target: { value: "M" },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Aplicar aos selecionados" }));

    await waitFor(() =>
      expect(setInterchangeDoctorRoles).toHaveBeenCalledWith(["370", "289"], "M"),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Papel “Médica” aplicado a 2 usuário(s).",
    );
    expect(screen.getAllByText("Médica", { selector: "td" })).toHaveLength(2);
    expect(
      screen.getByRole("checkbox", { name: `Selecionar ${doctors[0].name}` }),
    ).not.toBeChecked();
  });

  it("seleciona todos os usuários filtrados sem incluir os ocultos pela pesquisa", async () => {
    render(<InterchangeDoctorsPage />);
    await screen.findByText(doctors[0].name);
    fireEvent.change(screen.getByRole("searchbox", { name: "Nome" }), {
      target: { value: "deverson" },
    });

    fireEvent.click(
      screen.getByRole("checkbox", { name: "Selecionar todos os usuários filtrados" }),
    );

    expect(screen.getByRole("checkbox", { name: `Selecionar ${doctors[0].name}` })).toBeChecked();
    expect(
      screen.queryByRole("checkbox", { name: `Selecionar ${doctors[1].name}` }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("1 selecionado")).toBeVisible();
  });

  it("salva habilitação e desabilitação e atualiza o estado exibido", async () => {
    render(<InterchangeDoctorsPage />);
    const enableCheckbox = await screen.findByRole("checkbox", {
      name: `Disponibilizar ${doctors[1].name} no relatório`,
    });

    fireEvent.click(enableCheckbox);
    await waitFor(() => expect(setInterchangeDoctorActive).toHaveBeenCalledWith("289", true));
    expect(enableCheckbox).toBeChecked();
    expect(await screen.findByRole("status")).toHaveTextContent("habilitado");

    fireEvent.click(enableCheckbox);
    await waitFor(() => expect(setInterchangeDoctorActive).toHaveBeenLastCalledWith("289", false));
    expect(enableCheckbox).not.toBeChecked();
    expect(await screen.findByRole("status")).toHaveTextContent("desabilitado");
  });

  it("permite repetir a carga após falha do catálogo", async () => {
    getInterchangeDoctorCatalog
      .mockRejectedValueOnce(new Error("Falha de catálogo"))
      .mockResolvedValueOnce(doctors);
    render(<InterchangeDoctorsPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Tentar novamente" }));

    expect(await screen.findByText(doctors[0].name)).toBeVisible();
    expect(getInterchangeDoctorCatalog).toHaveBeenCalledTimes(2);
  });

  it("mantém o valor anterior e exibe falha quando não salva a habilitação", async () => {
    setInterchangeDoctorActive.mockRejectedValueOnce(new Error("Falha ao salvar"));
    render(<InterchangeDoctorsPage />);
    const checkbox = await screen.findByRole("checkbox", {
      name: `Disponibilizar ${doctors[1].name} no relatório`,
    });

    fireEvent.click(checkbox);

    expect(await screen.findByRole("alert")).toHaveTextContent("Falha ao salvar");
    expect(checkbox).not.toBeChecked();
  });

  it("informa quando o catálogo está vazio ou a pesquisa não encontra resultados", async () => {
    getInterchangeDoctorCatalog.mockResolvedValueOnce([]);
    const { unmount } = render(<InterchangeDoctorsPage />);
    expect(
      await screen.findByText("Nenhum usuário elegível foi encontrado no Tasy."),
    ).toBeVisible();

    unmount();
    getInterchangeDoctorCatalog.mockResolvedValueOnce(doctors);
    render(<InterchangeDoctorsPage />);
    await screen.findByText(doctors[0].name);
    fireEvent.change(screen.getByRole("searchbox", { name: "Nome" }), {
      target: { value: "inexistente" },
    });
    expect(screen.getByText("Nenhum usuário corresponde aos filtros.")).toBeVisible();
  });

  it("carrega a subaba de vínculos e permite escolher e habilitar um médico par", async () => {
    const physician = {
      code: "555",
      name: "Dra. Médica",
      username: "medica",
      role: "Médica",
      tasyStatus: "A",
      active: true,
    };
    getInterchangeDoctorCatalog.mockResolvedValueOnce([...doctors, physician]);
    getInterchangeNursePhysicianLinks.mockResolvedValueOnce([
      {
        nurseMemberSequence: "289",
        doctorMemberSequence: null,
        doctorName: null,
        doctorUsername: null,
        active: false,
      },
    ]);
    render(<InterchangeDoctorsPage />);
    await screen.findByText(doctors[1].name);

    expect(getInterchangeNursePhysicianLinks).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("tab", { name: "Enfermeiro x Médico" }));

    const physicianSelect = await screen.findByRole("combobox", {
      name: `Médico par de ${doctors[1].name}`,
    });
    fireEvent.change(physicianSelect, { target: { value: physician.code } });
    await waitFor(() =>
      expect(setInterchangeNursePhysicianLink).toHaveBeenCalledWith("289", "555", false),
    );

    const activeCheckbox = screen.getByRole("checkbox", {
      name: `Habilitar vínculo de ${doctors[1].name}`,
    });
    expect(activeCheckbox).not.toBeDisabled();
    fireEvent.click(activeCheckbox);

    await waitFor(() =>
      expect(setInterchangeNursePhysicianLink).toHaveBeenLastCalledWith("289", "555", true),
    );
    expect(activeCheckbox).toBeChecked();
    expect(await screen.findByRole("status")).toHaveTextContent(
      `Vínculo de ${doctors[1].name} atualizado.`,
    );
  });
});
