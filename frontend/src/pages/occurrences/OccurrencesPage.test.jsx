import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getOccurrenceCatalog,
  updateOccurrenceConfiguration,
} from "../../services/admin/catalogs/occurrencesCatalogService";
import { getOccurrenceAttachments } from "../../services/admin/catalogs/occurrenceAttachmentsService";
import { getOccurrenceProtocolDuplicates } from "../../services/audit/occurrenceProtocolsService";
import OccurrencesPage from "./OccurrencesPage";

vi.mock("../../services/admin/catalogs/occurrencesCatalogService", () => ({
  getOccurrenceCatalog: vi.fn(),
  updateOccurrenceConfiguration: vi.fn(),
}));

vi.mock("../../services/admin/catalogs/occurrenceAttachmentsService", () => ({
  getOccurrenceAttachmentContent: vi.fn(),
  getOccurrenceAttachmentContentUrl: vi.fn(),
  getOccurrenceAttachmentDownloadUrl: vi.fn(),
  getOccurrenceAttachments: vi.fn(),
}));

vi.mock("../../services/audit/occurrenceProtocolsService", () => ({
  getOccurrenceProtocolDuplicates: vi.fn(),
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

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.clearAllMocks();
  getOccurrenceCatalog.mockResolvedValue(catalog);
  updateOccurrenceConfiguration.mockResolvedValue({});
  getOccurrenceProtocolDuplicates.mockResolvedValue([]);
  getOccurrenceAttachments.mockResolvedValue([]);
});

describe("OccurrencesPage", () => {
  it("explica o uso das Configurações para Alertas e carrega anexos ao abrir a aba", async () => {
    render(<OccurrencesPage />);

    fireEvent.doubleClick(
      (await screen.findByText("(OK) Guia referência não localizada")).closest("tr"),
    );

    const configurationTab = screen.getByRole("tab", { name: "Configurações" });
    const attachmentsTab = screen.getByRole("tab", { name: "Anexos" });
    const configurationPanel = document.getElementById("occurrence-detail-configuration-panel");
    const attachmentsPanel = document.getElementById("occurrence-detail-attachments-panel");

    expect(configurationTab).toHaveAttribute("aria-selected", "true");
    expect(configurationPanel).toBeVisible();
    expect(
      within(configurationPanel).getByText(
        "As informações de exibição são configuradas para ocorrências classificadas como Protocolo.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Regras" })).not.toBeInTheDocument();
    expect(getOccurrenceAttachments).not.toHaveBeenCalled();

    fireEvent.click(attachmentsTab);
    expect(attachmentsTab).toHaveAttribute("aria-selected", "true");
    expect(attachmentsPanel).toBeVisible();
    await waitFor(() => expect(getOccurrenceAttachments).toHaveBeenCalledWith(119));

    fireEvent.click(configurationTab);
    expect(configurationPanel).toBeVisible();
    expect(attachmentsPanel).not.toBeVisible();
  });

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

  it("permite tentar novamente quando o catálogo não carrega", async () => {
    getOccurrenceCatalog
      .mockRejectedValueOnce(new Error("Oracle indisponível"))
      .mockResolvedValueOnce(catalog);

    render(<OccurrencesPage />);

    expect(await screen.findByText("Oracle indisponível")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(await screen.findByText("(OK) Guia referência não localizada")).toBeInTheDocument();
    expect(getOccurrenceCatalog).toHaveBeenCalledTimes(2);
  });

  it("salva alterações de configuração e apresenta falha do serviço", async () => {
    updateOccurrenceConfiguration
      .mockResolvedValueOnce({ occurrenceType: "P", enabled: true })
      .mockRejectedValueOnce(new Error("Oracle indisponível"));
    render(<OccurrencesPage />);

    const occurrenceType = await screen.findByRole("combobox", {
      name: "Tipo de ocorrência: (OK) Guia referência não localizada",
    });
    fireEvent.change(occurrenceType, { target: { value: "P" } });

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Configuração da ocorrência salva.",
    );
    expect(updateOccurrenceConfiguration).toHaveBeenLastCalledWith(119, {
      occurrenceType: "P",
      enabled: true,
    });

    fireEvent.change(occurrenceType, { target: { value: "A" } });
    expect(await screen.findByText("Oracle indisponível")).toBeInTheDocument();
  });

  it("avisa sobre material ou procedimento repetido ao configurar um segundo Protocolo", async () => {
    getOccurrenceProtocolDuplicates.mockResolvedValueOnce([
      {
        code: "PROTO-1",
        description: "Protocolo existente",
        items: [{ code: "40302571", description: "Procedimento teste" }],
      },
    ]);
    vi.stubGlobal("confirm", vi.fn().mockReturnValue(true));
    updateOccurrenceConfiguration.mockResolvedValueOnce({ occurrenceType: "P", enabled: true });
    render(<OccurrencesPage />);

    fireEvent.change(
      await screen.findByRole("combobox", {
        name: "Tipo de ocorrência: (OK) Guia referência não localizada",
      }),
      { target: { value: "P" } },
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Configuração da ocorrência salva.",
    );
    expect(window.confirm).toHaveBeenCalledWith(
      expect.stringContaining("40302571 — Procedimento teste"),
    );
    expect(updateOccurrenceConfiguration).toHaveBeenCalledWith(119, {
      occurrenceType: "P",
      enabled: true,
    });
  });

  it("permite cancelar a classificação como Protocolo quando há item repetido", async () => {
    getOccurrenceProtocolDuplicates.mockResolvedValueOnce([
      { code: "PROTO-1", description: "Protocolo existente", items: [] },
    ]);
    vi.stubGlobal("confirm", vi.fn().mockReturnValue(false));
    render(<OccurrencesPage />);

    fireEvent.change(
      await screen.findByRole("combobox", {
        name: "Tipo de ocorrência: (OK) Guia referência não localizada",
      }),
      { target: { value: "P" } },
    );

    await waitFor(() => expect(window.confirm).toHaveBeenCalled());
    expect(updateOccurrenceConfiguration).not.toHaveBeenCalled();
    expect(screen.queryByText("Configuração da ocorrência salva.")).not.toBeInTheDocument();
  });

  it("permite navegar pelas seções principais e voltar do detalhe", async () => {
    render(<OccurrencesPage />);
    const occurrenceTab = screen.getByRole("tab", { name: "Ocorrências" });
    const typesTab = screen.getByRole("tab", { name: "Tipos de Ocorrência" });

    fireEvent.keyDown(occurrenceTab, { key: "End" });
    expect(typesTab).toHaveAttribute("aria-selected", "true");
    expect(typesTab).toHaveFocus();
    fireEvent.keyDown(typesTab, { key: "Home" });
    expect(occurrenceTab).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(occurrenceTab, { key: "ArrowDown" });
    expect(typesTab).toHaveAttribute("aria-selected", "true");

    fireEvent.click(occurrenceTab);
    fireEvent.doubleClick(
      (await screen.findByText("(OK) Guia referência não localizada")).closest("tr"),
    );
    const configurationTab = screen.getByRole("tab", { name: "Configurações" });
    const attachmentsTab = screen.getByRole("tab", { name: "Anexos" });
    fireEvent.keyDown(configurationTab, { key: "ArrowRight" });
    expect(attachmentsTab).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(attachmentsTab, { key: "Home" });
    expect(configurationTab).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(configurationTab, { key: "End" });
    expect(attachmentsTab).toHaveAttribute("aria-selected", "true");

    fireEvent.click(screen.getByRole("button", { name: "← Voltar" }));
    expect(screen.getByRole("tab", { name: "Ocorrências" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByText("(OK) Guia referência não localizada")).toBeInTheDocument();
  });
});
