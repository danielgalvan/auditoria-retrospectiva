import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getInterchangeDoctorCatalog,
  setInterchangeDoctorActive,
} from "../../services/interchangeDoctorsService";
import InterchangeDoctorsPage from "./InterchangeDoctorsPage";

vi.mock("../../services/interchangeDoctorsService", () => ({
  getInterchangeDoctorCatalog: vi.fn(),
  setInterchangeDoctorActive: vi.fn(),
}));

const doctors = [
  { code: "370", name: "Deverson Carachenski do Carmo", tasyStatus: "A", active: true },
  { code: "289", name: "Diogo Gumz Korz", tasyStatus: "I", active: false },
];

beforeEach(() => {
  vi.clearAllMocks();
  getInterchangeDoctorCatalog.mockResolvedValue(doctors);
  setInterchangeDoctorActive.mockResolvedValue({});
});

afterEach(() => cleanup());

describe("InterchangeDoctorsPage", () => {
  it("carrega o catálogo e apresenta situação Tasy e habilitação", async () => {
    render(<InterchangeDoctorsPage />);

    expect(await screen.findByText(doctors[0].name)).toBeVisible();
    expect(screen.getByText("Ativo")).toBeVisible();
    expect(screen.getByText("Inativo")).toBeVisible();
    expect(
      screen.getByRole("checkbox", { name: `Disponibilizar ${doctors[0].name} no relatório` }),
    ).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: `Disponibilizar ${doctors[1].name} no relatório` }),
    ).not.toBeChecked();
  });

  it("filtra por nome ou código", async () => {
    render(<InterchangeDoctorsPage />);
    await screen.findByText(doctors[0].name);

    fireEvent.change(screen.getByRole("searchbox", { name: "Pesquisar médico" }), {
      target: { value: "289" },
    });

    expect(screen.getByText(doctors[1].name)).toBeVisible();
    expect(screen.queryByText(doctors[0].name)).not.toBeInTheDocument();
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
    expect(await screen.findByText("Nenhum médico elegível foi encontrado no Tasy.")).toBeVisible();

    unmount();
    getInterchangeDoctorCatalog.mockResolvedValueOnce(doctors);
    render(<InterchangeDoctorsPage />);
    await screen.findByText(doctors[0].name);
    fireEvent.change(screen.getByRole("searchbox", { name: "Pesquisar médico" }), {
      target: { value: "inexistente" },
    });
    expect(screen.getByText("Nenhum médico corresponde à pesquisa.")).toBeVisible();
  });
});
