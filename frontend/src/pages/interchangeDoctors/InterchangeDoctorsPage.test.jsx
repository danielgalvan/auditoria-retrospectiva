import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getInterchangeDoctorCatalog,
  setInterchangeDoctorActive,
  setInterchangeDoctorRoles,
} from "../../services/interchangeDoctorsService";
import {
  getCatalogFilterPreference,
  saveCatalogFilterPreference,
} from "../../services/catalogFilterPreferencesService";
import InterchangeDoctorsPage from "./InterchangeDoctorsPage";

vi.mock("../../services/interchangeDoctorsService", () => ({
  getInterchangeDoctorCatalog: vi.fn(),
  setInterchangeDoctorActive: vi.fn(),
  setInterchangeDoctorRoles: vi.fn(),
}));

vi.mock("../../services/catalogFilterPreferencesService", () => ({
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
});
