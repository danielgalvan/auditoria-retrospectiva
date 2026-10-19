import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getOccurrenceCatalog,
  updateOccurrenceConfiguration,
} from "../../services/admin/catalogs/occurrencesCatalogService";
import OccurrencesPage from "./OccurrencesPage";

vi.mock("../../services/admin/catalogs/occurrencesCatalogService", () => ({
  getOccurrenceCatalog: vi.fn(),
  updateOccurrenceConfiguration: vi.fn(),
}));

const catalog = [
  {
    sequence: 119,
    code: "CM00057",
    description: "(OK) Guia referência não localizada",
    classification: "Contas Médicas / Intercâmbio",
    occurrenceType: "A",
    enabled: true,
  },
  {
    sequence: 733,
    code: "CM0225",
    description: "(NOK) Antonio - Evento apresentado",
    classification: "Contas Médicas",
    occurrenceType: "A",
    enabled: true,
  },
  {
    sequence: 730,
    code: "INT0104",
    description: "(NOK) Gabriel - CNES não informado",
    classification: "Intercâmbio",
    occurrenceType: "P",
    enabled: false,
  },
  {
    sequence: 444,
    code: "CM00055",
    description: "Tipo de faturamento parcial",
    classification: "Contas Médicas",
    occurrenceType: null,
    enabled: false,
  },
];

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  getOccurrenceCatalog.mockResolvedValue(catalog);
  updateOccurrenceConfiguration.mockResolvedValue({});
});

describe("OccurrencesPage", () => {
  it("filtra por código, ocorrência, habilitação, classificação e tipo", async () => {
    render(<OccurrencesPage />);

    await screen.findByText("(OK) Guia referência não localizada");
    const codeFilter = screen.getByRole("searchbox", { name: "Código" });
    const descriptionFilter = screen.getByRole("searchbox", { name: "Ocorrência" });
    const enabledFilter = screen.getByRole("combobox", { name: "Habilitado" });
    const classificationFilter = screen.getByRole("combobox", { name: "Classificação" });
    const typeFilter = screen.getByRole("combobox", { name: "Tipo" });

    fireEvent.change(codeFilter, { target: { value: "cm00057" } });
    expect(screen.getByText("(OK) Guia referência não localizada")).toBeInTheDocument();
    expect(screen.queryByText("(NOK) Antonio - Evento apresentado")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    fireEvent.change(descriptionFilter, { target: { value: "referencia" } });
    expect(screen.getByText("(OK) Guia referência não localizada")).toBeInTheDocument();
    expect(screen.queryByText("(NOK) Gabriel - CNES não informado")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    fireEvent.change(enabledFilter, { target: { value: "disabled" } });
    expect(screen.queryByText("(OK) Guia referência não localizada")).not.toBeInTheDocument();
    expect(screen.getByText("(NOK) Gabriel - CNES não informado")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    fireEvent.change(classificationFilter, {
      target: { value: "Contas Médicas / Intercâmbio" },
    });
    expect(screen.getByText("(OK) Guia referência não localizada")).toBeInTheDocument();
    expect(screen.queryByText("(NOK) Gabriel - CNES não informado")).not.toBeInTheDocument();
    expect(screen.queryByText("(NOK) Antonio - Evento apresentado")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    fireEvent.change(typeFilter, { target: { value: "P" } });
    expect(screen.getByText("(NOK) Gabriel - CNES não informado")).toBeInTheDocument();
    expect(screen.queryByText("(OK) Guia referência não localizada")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    fireEvent.change(typeFilter, { target: { value: "__sem_tipo__" } });
    expect(screen.getByText("Tipo de faturamento parcial")).toBeInTheDocument();
    expect(screen.queryByText("(OK) Guia referência não localizada")).not.toBeInTheDocument();
  });

  it("informa quando nenhum registro corresponde aos filtros e permite limpar", async () => {
    render(<OccurrencesPage />);

    await screen.findByText("(OK) Guia referência não localizada");
    fireEvent.change(screen.getByRole("searchbox", { name: "Código" }), {
      target: { value: "inexistente" },
    });

    expect(screen.getByRole("status")).toHaveTextContent(
      "Nenhuma ocorrência corresponde aos filtros.",
    );

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(screen.getByText("(OK) Guia referência não localizada")).toBeInTheDocument();
  });
});
