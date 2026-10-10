import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  deleteGroupClassification,
  enableGroupClassification,
  getGroupClassificationCatalog,
  setGroupClassificationActive,
} from "../../../services/admin/groups/groupClassificationsService";
import {
  getCatalogFilterPreference,
  saveCatalogFilterPreference,
} from "../../../services/admin/catalogs/catalogFilterPreferencesService";
import GroupClassificationsPage from "./GroupClassificationsPage";

vi.mock("../../../services/admin/groups/groupClassificationsService", () => ({
  deleteGroupClassification: vi.fn(),
  enableGroupClassification: vi.fn(),
  getGroupClassificationCatalog: vi.fn(),
  setGroupClassificationActive: vi.fn(),
}));

vi.mock("../../../services/admin/catalogs/catalogFilterPreferencesService", () => ({
  getCatalogFilterPreference: vi.fn(),
  saveCatalogFilterPreference: vi.fn(),
}));

const catalog = [
  {
    classificationSequence: 10,
    description: "Auditoria Médica",
    configurationSequence: null,
    configurationStatus: "I",
    enabled: false,
  },
  {
    classificationSequence: 20,
    description: "Auditoria de Enfermagem",
    configurationSequence: 200,
    configurationStatus: "A",
    enabled: true,
  },
  {
    classificationSequence: 30,
    description: "Auditoria Odontológica",
    configurationSequence: 300,
    configurationStatus: "I",
    enabled: false,
  },
];

function renderPage() {
  return render(
    <MemoryRouter>
      <GroupClassificationsPage />
    </MemoryRouter>,
  );
}

async function waitForCatalog() {
  await screen.findByText("Auditoria Médica");
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  getGroupClassificationCatalog.mockResolvedValue(catalog);
  getCatalogFilterPreference.mockResolvedValue({ found: false, filters: null });
  saveCatalogFilterPreference.mockResolvedValue({ saved: true });
  enableGroupClassification.mockResolvedValue({ enabled: true });
  setGroupClassificationActive.mockResolvedValue({ active: false });
  deleteGroupClassification.mockResolvedValue({ removed: true, groupsRemoved: 2 });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("GroupClassificationsPage", () => {
  it("carrega o catálogo e diferencia classificações novas, ativas e inativas", async () => {
    renderPage();
    await waitForCatalog();

    expect(getGroupClassificationCatalog).toHaveBeenCalledOnce();
    expect(screen.getByText("Não configurada")).toBeInTheDocument();
    expect(screen.getByText("Habilitada")).toBeInTheDocument();
    expect(screen.getByText("Inativa")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Habilitar" })).not.toBeInTheDocument();
    expect(
      screen.queryByText("Selecione uma classificação para ver as ações."),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Auditoria Médica").closest("tr"));
    expect(screen.getByRole("button", { name: "Habilitar" })).toBeInTheDocument();
    fireEvent.click(screen.getByText("Auditoria de Enfermagem").closest("tr"));
    expect(screen.getByRole("link", { name: "Configurar grupos" })).toHaveAttribute(
      "href",
      "/cadastros/grupos/20",
    );
    expect(screen.getByRole("button", { name: "Inativar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Excluir" })).toBeInTheDocument();
  });

  it("permite repetir o carregamento quando a consulta inicial falha", async () => {
    getGroupClassificationCatalog.mockRejectedValueOnce(new Error("Banco indisponível."));
    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("Banco indisponível.");
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(await screen.findByText("Auditoria Médica")).toBeInTheDocument();
    expect(getGroupClassificationCatalog).toHaveBeenCalledTimes(2);
  });

  it("habilita, inativa e reativa as classificações pela operação correspondente", async () => {
    renderPage();
    await waitForCatalog();

    fireEvent.click(screen.getByText("Auditoria Médica").closest("tr"));
    fireEvent.click(screen.getByRole("button", { name: "Habilitar" }));
    await waitFor(() => expect(enableGroupClassification).toHaveBeenCalledWith(10));

    fireEvent.click(screen.getByText("Auditoria de Enfermagem").closest("tr"));
    fireEvent.click(screen.getByRole("button", { name: "Inativar" }));
    await waitFor(() => expect(setGroupClassificationActive).toHaveBeenCalledWith(20, false));

    fireEvent.click(screen.getByText("Auditoria Odontológica").closest("tr"));
    fireEvent.click(screen.getByRole("button", { name: "Reativar" }));
    await waitFor(() => expect(setGroupClassificationActive).toHaveBeenCalledWith(30, true));
  });

  it("pede confirmação e informa que a exclusão alcança as configurações vinculadas", async () => {
    renderPage();
    await waitForCatalog();

    fireEvent.click(screen.getByText("Auditoria de Enfermagem").closest("tr"));
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));

    expect(screen.getByRole("dialog", { name: "Excluir classificação" })).toHaveTextContent(
      "todas as configurações de papéis dos grupos vinculados",
    );
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Os cadastros do Tasy não serão alterados.",
    );

    fireEvent.click(screen.getByRole("button", { name: "Excluir classificação" }));

    await waitFor(() => expect(deleteGroupClassification).toHaveBeenCalledWith(20));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Classificação “Auditoria de Enfermagem” excluída."),
    ).not.toBeInTheDocument();
  });

  it("filtra o catálogo por descrição ou código", async () => {
    renderPage();
    await waitForCatalog();

    fireEvent.change(screen.getByRole("searchbox", { name: "Filtrar" }), {
      target: { value: "30" },
    });

    expect(screen.getByText("Auditoria Odontológica")).toBeInTheDocument();
    expect(screen.queryByText("Auditoria Médica")).not.toBeInTheDocument();
  });

  it("filtra classificações ativas, inativas ou todas", async () => {
    renderPage();
    await waitForCatalog();

    const statusFilter = screen.getByRole("combobox", { name: "Filtrar por situação" });
    fireEvent.change(statusFilter, { target: { value: "active" } });
    expect(screen.getByText("Auditoria de Enfermagem")).toBeInTheDocument();
    expect(screen.queryByText("Auditoria Médica")).not.toBeInTheDocument();
    expect(screen.queryByText("Auditoria Odontológica")).not.toBeInTheDocument();

    fireEvent.change(statusFilter, { target: { value: "unconfigured" } });
    expect(screen.getByText("Auditoria Médica")).toBeInTheDocument();
    expect(screen.queryByText("Auditoria de Enfermagem")).not.toBeInTheDocument();
    expect(screen.queryByText("Auditoria Odontológica")).not.toBeInTheDocument();

    fireEvent.change(statusFilter, { target: { value: "inactive" } });
    expect(screen.getByText("Auditoria Odontológica")).toBeInTheDocument();
    expect(screen.queryByText("Auditoria Médica")).not.toBeInTheDocument();

    fireEvent.change(statusFilter, { target: { value: "all" } });
    expect(screen.getByText("Auditoria Médica")).toBeInTheDocument();
  });

  it("restaura busca e situação salvas e não as grava novamente na carga", async () => {
    getCatalogFilterPreference.mockResolvedValue({
      found: true,
      filters: { filter: "Odontológica", statusFilter: "inactive" },
    });

    renderPage();

    const searchFilter = await screen.findByRole("searchbox", { name: "Filtrar" });
    await waitFor(() => expect(searchFilter).toHaveValue("Odontológica"));
    expect(screen.getByRole("combobox", { name: "Filtrar por situação" })).toHaveValue("inactive");
    expect(await screen.findByText("Auditoria Odontológica")).toBeInTheDocument();
    expect(screen.queryByText("Auditoria Médica")).not.toBeInTheDocument();
    expect(getCatalogFilterPreference).toHaveBeenCalledWith("classifications", null);
    expect(saveCatalogFilterPreference).not.toHaveBeenCalled();
  });

  it("salva automaticamente a combinação mais recente dos filtros após o debounce", async () => {
    getCatalogFilterPreference.mockResolvedValue({
      found: true,
      filters: { filter: "", statusFilter: "all" },
    });
    renderPage();

    const searchFilter = await screen.findByRole("searchbox", { name: "Filtrar" });
    await waitFor(() => expect(getCatalogFilterPreference).toHaveBeenCalledOnce());
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    vi.useFakeTimers();
    fireEvent.change(searchFilter, { target: { value: "Auditoria" } });
    await act(async () => vi.advanceTimersByTimeAsync(300));
    fireEvent.change(screen.getByRole("combobox", { name: "Filtrar por situação" }), {
      target: { value: "inactive" },
    });
    await act(async () => vi.advanceTimersByTimeAsync(499));
    expect(saveCatalogFilterPreference).not.toHaveBeenCalled();

    await act(async () => vi.advanceTimersByTimeAsync(1));

    expect(saveCatalogFilterPreference).toHaveBeenCalledOnce();
    expect(saveCatalogFilterPreference).toHaveBeenCalledWith(
      "classifications",
      { filter: "Auditoria", statusFilter: "inactive" },
      null,
    );
  });
});
