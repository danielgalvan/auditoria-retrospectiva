import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getOccurrenceCatalog,
  getOccurrenceFilterItems,
  getOccurrenceRuleFilters,
  getOccurrenceRules,
  updateOccurrenceConfiguration,
} from "../../services/admin/catalogs/occurrencesCatalogService";
import OccurrencesPage from "./OccurrencesPage";

vi.mock("../../services/admin/catalogs/occurrencesCatalogService", () => ({
  getOccurrenceCatalog: vi.fn(),
  getOccurrenceFilterItems: vi.fn(),
  getOccurrenceRuleFilters: vi.fn(),
  getOccurrenceRules: vi.fn(),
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
  getOccurrenceRules.mockResolvedValue([]);
  getOccurrenceRuleFilters.mockResolvedValue([]);
  getOccurrenceFilterItems.mockResolvedValue([]);
  updateOccurrenceConfiguration.mockResolvedValue({});
});

describe("OccurrencesPage", () => {
  it("apresenta Alertas e Protocolos na subaba somente para consulta", async () => {
    render(<OccurrencesPage />);

    await screen.findByText("(OK) Guia referência não localizada");
    const typesTab = screen.getByRole("tab", { name: "Tipos de Ocorrência" });
    fireEvent.click(typesTab);

    expect(typesTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Ocorrências" })).toHaveAttribute(
      "aria-selected",
      "false",
    );

    const panel = screen.getByRole("tabpanel", { name: "Tipos de Ocorrência" });
    const table = within(panel).getByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Tipo de ocorrência" })).toBeVisible();
    expect(
      within(table)
        .getAllByRole("row")
        .map((row) => row.textContent.trim()),
    ).toEqual(["Tipo de ocorrência", "Alertas", "Protocolos"]);
    expect(within(panel).queryByRole("button")).not.toBeInTheDocument();
    expect(within(panel).queryByRole("combobox")).not.toBeInTheDocument();
  });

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

  it("seleciona a primeira regra e carrega automaticamente seus filtros e itens", async () => {
    getOccurrenceRules.mockResolvedValue([
      {
        sequence: 804,
        name: "Regra de validação",
        validFrom: "2026-01-01T00:00:00",
        validTo: null,
        current: true,
      },
    ]);
    getOccurrenceRuleFilters.mockResolvedValue([
      { sequence: 9001, active: true, name: "Material faturado", type: "Material" },
      { sequence: 9002, active: false, name: "Procedimento realizado", type: "Procedimento" },
    ]);

    render(<OccurrencesPage />);
    const occurrenceRow = (await screen.findByText("(OK) Guia referência não localizada")).closest(
      "tr",
    );
    fireEvent.doubleClick(occurrenceRow);

    const ruleRow = (await screen.findByText("Regra de validação")).closest("tr");
    expect(ruleRow).toHaveClass("is-selected");

    expect(await screen.findByText("Material faturado")).toBeInTheDocument();
    expect(screen.getByText("Procedimento realizado")).toBeInTheDocument();
    expect(screen.getByText("Material faturado").closest("tr")).toHaveClass("is-selected");
    expect(screen.getByText("Material")).toBeInTheDocument();
    expect(screen.getByText("Procedimento")).toBeInTheDocument();
    expect(screen.getByText("Inativo")).toBeInTheDocument();
    expect(getOccurrenceRuleFilters).toHaveBeenCalledWith(119, 804);
    expect(
      await screen.findByText("Nenhum procedimento ou material cadastrado."),
    ).toBeInTheDocument();
    expect(getOccurrenceFilterItems).toHaveBeenCalledWith(119, 804, 9001);
  });

  it("carrega a grade e os detalhes do procedimento ao selecionar seu filtro e item", async () => {
    getOccurrenceRules.mockResolvedValue([
      { sequence: 804, name: "Regra de validação", current: true },
    ]);
    getOccurrenceRuleFilters.mockResolvedValue([
      { sequence: 9002, active: true, name: "Procedimento realizado", type: "Procedimento" },
    ]);
    getOccurrenceFilterItems.mockResolvedValue([
      {
        sequence: 1,
        type: "P",
        procedureCode: "40302571",
        procedureDescription: "Troponina - Pesquisa E/Ou Dosagem",
        procedureGroupCode: "8031302",
        procedureGroup: "Grupo Tuss",
        specialtyCode: "27000001",
        specialty: "Hemoterapia",
        areaCode: "80",
        area: "Área Tuss",
        structureCode: "1",
        structure: "2ª Consulta",
        expenseTypeDescription: "Procedimentos",
        revenueGroup: "SADT",
        serviceGroup: "Grupo serviço",
        valueTypeDescription: "Calculado",
        minimumValue: 5,
        maximumValue: 10,
        weekdayDescription: "Todos",
        holidayDescription: "Não",
        holidayTypeDescription: "Todos",
        startTime: "08:00",
        endTime: "18:00",
        accessRouteDescription: "Única ou principal",
        highCostProviderDescription: "Não",
        networkTypeDescription: "Básica",
        toothDescription: "Todos",
        toothFaceDescription: "Todos",
        mouthRegionDescription: "Todos",
        techniqueDescription: "Todos",
        emergencyAdditionDescription: "Todos",
      },
    ]);

    render(<OccurrencesPage />);
    fireEvent.doubleClick(
      (await screen.findByText("(OK) Guia referência não localizada")).closest("tr"),
    );
    fireEvent.click((await screen.findByText("Regra de validação")).closest("tr"));
    fireEvent.click((await screen.findByText("Procedimento realizado")).closest("tr"));

    expect(await screen.findByText("Código procedimento")).toBeInTheDocument();
    expect(screen.getByText("40302571")).toBeInTheDocument();
    expect(getOccurrenceFilterItems).toHaveBeenCalledWith(119, 804, 9002);
    const detailsButton = screen.getByRole("button", { name: "Ver detalhes" });
    expect(detailsButton).toBeDisabled();
    fireEvent.click((await screen.findByText("Troponina - Pesquisa E/Ou Dosagem")).closest("tr"));
    expect(detailsButton).toBeEnabled();
    fireEvent.click(detailsButton);
    expect(screen.getByRole("button", { name: "Grid" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Detalhes do procedimento" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("Ocorrência CM00057: (OK) Guia referência não localizada"),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Regras" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Filtros" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Detalhes do procedimento" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Identificação do procedimento" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Valores e cobrança" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Condições de atendimento" })).toBeNull();
    expect(screen.getByText("40302571 - Troponina - Pesquisa E/Ou Dosagem")).toBeInTheDocument();
    expect(screen.getByText("8031302 - Grupo Tuss")).toBeInTheDocument();
    expect(screen.getByText("27000001 - Hemoterapia")).toBeInTheDocument();
    expect(screen.getByText("80 - Área Tuss")).toBeInTheDocument();
    expect(screen.getByText("1 - 2ª Consulta")).toBeInTheDocument();
    expect(screen.getByText("Tipo despesa procedimento")).toBeInTheDocument();
    expect(screen.getByText("Valor mínimo item")).toBeInTheDocument();
    expect(screen.getByText("R$ 5,00")).toBeInTheDocument();
    expect(screen.getByText("Única ou principal")).toBeInTheDocument();
    const detailRows = [...document.querySelectorAll(".occurrence-filter-item-details-row")];
    expect(
      detailRows.map((row) => [...row.querySelectorAll("dt")].map((label) => label.textContent)),
    ).toEqual([
      ["Procedimento", "Grupo procedimento", "Especialidade", "Área procedimento", "Estrutura"],
      ["Tipo despesa procedimento", "Grupo de receita", "Grupo de serviço"],
      [
        "Tipo de valor",
        "Valor mínimo item",
        "Valor máximo item",
        "Dia semana",
        "Feriado",
        "Tipo feriado",
        "Hora inicial",
        "Hora final",
      ],
      [
        "Via acesso",
        "Prestador de alto custo",
        "Tipo de rede",
        "Técnica utilizada",
        "Acréscimo urgência/emergência",
      ],
      ["Dente", "Face do dente", "Região boca"],
    ]);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Grid" }));
    expect(screen.getByRole("heading", { name: "Procedimentos" })).toBeInTheDocument();
  });

  it("carrega a grade e os detalhes do material ao selecionar seu filtro e item", async () => {
    getOccurrenceRules.mockResolvedValue([
      { sequence: 804, name: "Regra de validação", current: true },
    ]);
    getOccurrenceRuleFilters.mockResolvedValue([
      { sequence: 9001, active: true, name: "Material faturado", type: "Material" },
    ]);
    getOccurrenceFilterItems.mockResolvedValue([
      {
        sequence: 43,
        type: "M",
        structureCode: "22",
        structure: "OPME",
        materialCode: "90010027",
        materialDescription: "Material exemplo",
        materialSequence: "1",
        materialGroup: "AUT0037 - Centro de infusão",
        providerTypeDescription: "Fornecedor",
        providerRelationshipTypeDescription: "Cooperado",
        materialTussDescription: "Não se aplica",
        expenseTypeDescription: "Gases medicinais",
        valueTypeDescription: "Calculado",
        minimumValue: 0,
        maximumValue: 50,
        weekdayDescription: "Dias de trabalho",
        holidayDescription: "Não",
        holidayTypeDescription: "Estadual",
        startTime: "08:00",
        endTime: "18:00",
        unitValueDescription: "Sim",
        highCostProviderDescription: "Não",
        ptuPackageDescription: "Não",
        emergencyAdditionDescription: "Todos",
      },
    ]);

    render(<OccurrencesPage />);
    fireEvent.doubleClick(
      (await screen.findByText("(OK) Guia referência não localizada")).closest("tr"),
    );
    fireEvent.click((await screen.findByText("Regra de validação")).closest("tr"));
    fireEvent.click((await screen.findByText("Material faturado")).closest("tr"));

    expect(await screen.findByText("Código estrutura")).toBeInTheDocument();
    expect(screen.getByText("Código material")).toBeInTheDocument();
    expect(screen.getByText("90010027")).toBeInTheDocument();
    const detailsButton = screen.getByRole("button", { name: "Ver detalhes" });
    expect(detailsButton).toBeDisabled();
    fireEvent.click((await screen.findByText("Material exemplo")).closest("tr"));
    expect(detailsButton).toBeEnabled();
    fireEvent.click(detailsButton);
    expect(screen.getByRole("button", { name: "Grid" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Detalhes do material" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Regras" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Filtros" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Detalhes do material" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Identificação do material" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Valores e condições" })).toBeNull();
    expect(screen.getByText("22 - OPME")).toBeInTheDocument();
    expect(screen.getByText("90010027/1 - Material exemplo")).toBeInTheDocument();
    expect(screen.getByText("Tipo despesa material")).toBeInTheDocument();
    expect(screen.getByText("Tipo prestador fornecedor")).toBeInTheDocument();
    expect(screen.getByText("Tipo relação prestador fornecedor")).toBeInTheDocument();
    expect(screen.getByText("Consistência de valor")).toBeInTheDocument();
    expect(screen.getByText("Material TUSS")).toBeInTheDocument();
    expect(screen.getByText("Dia semana")).toBeInTheDocument();
    expect(screen.getByText("Tipo feriado")).toBeInTheDocument();
    expect(screen.getByText("Valor unitário")).toBeInTheDocument();
    expect(screen.getByText("Pacote PTU")).toBeInTheDocument();
    expect(screen.getByText("Acréscimo urgência/emergência")).toBeInTheDocument();
    const detailRows = [...document.querySelectorAll(".occurrence-filter-item-details-row")];
    expect(
      detailRows.map((row) => [...row.querySelectorAll("dt")].map((label) => label.textContent)),
    ).toEqual([
      ["Tipo despesa material", "Estrutura", "Grupo material", "Material"],
      [
        "Tipo prestador fornecedor",
        "Tipo relação prestador fornecedor",
        "Dia semana",
        "Feriado",
        "Tipo feriado",
        "Hora inicial",
        "Hora final",
      ],
      ["Consistência de valor", "Valor mínimo item", "Valor máximo item", "Valor unitário"],
      ["Prestador de alto custo", "Material TUSS", "Pacote PTU", "Acréscimo urgência/emergência"],
    ]);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Grid" }));
    expect(screen.getByRole("heading", { name: "Materiais" })).toBeInTheDocument();
  });
});
