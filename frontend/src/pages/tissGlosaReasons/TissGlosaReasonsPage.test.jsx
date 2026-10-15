import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import TissGlosaReasonsPage from "./TissGlosaReasonsPage";

const mocks = vi.hoisted(() => ({
  useTissGlosaReasonsCatalog: vi.fn(),
  preferenceContexts: [],
  setEnabled: vi.fn(),
  setRequiresOpinion: vi.fn(),
  loadCatalog: vi.fn(),
}));

vi.mock("./useTissGlosaReasonsCatalog", () => ({
  useTissGlosaReasonsCatalog: mocks.useTissGlosaReasonsCatalog,
}));
vi.mock("../../hooks/useCatalogFilterPreferences", async () => {
  const React = await import("react");
  return {
    useCatalogFilterPreferences: ({ context, initialFilters }) => {
      mocks.preferenceContexts.push(context);
      const [filters, setFilters] = React.useState(initialFilters);
      return {
        filters,
        setFilters,
        loadError: "",
        saveError: "",
        isSaving: false,
        retryLoad: vi.fn(),
        retrySave: vi.fn(),
      };
    },
  };
});

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.preferenceContexts.length = 0;
  mocks.useTissGlosaReasonsCatalog.mockReturnValue({
    catalog: [
      { sequence: 4, code: "1005", description: "Atendimento anterior", enabled: false },
      {
        sequence: 9,
        code: "1006",
        description: "Cobrança indevida",
        enabled: true,
        requiresOpinion: true,
      },
    ],
    loading: false,
    saving: false,
    error: "",
    feedback: "",
    loadCatalog: mocks.loadCatalog,
    setEnabled: mocks.setEnabled,
    setRequiresOpinion: mocks.setRequiresOpinion,
  });
  mocks.setEnabled.mockResolvedValue(true);
  mocks.setRequiresOpinion.mockResolvedValue(true);
});

describe("TissGlosaReasonsPage", () => {
  it("filtra por código, persiste os filtros pelo contexto e limpa filtros", () => {
    render(<TissGlosaReasonsPage />);

    expect(mocks.preferenceContexts).toContain("tiss_glosa_reasons");
    fireEvent.change(screen.getByLabelText("Código TISS"), { target: { value: "1005" } });
    expect(screen.getByLabelText("Código TISS")).toHaveValue("1005");
    expect(screen.getByText("Atendimento anterior")).toBeInTheDocument();
    expect(screen.queryByText("Cobrança indevida")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(screen.getByLabelText("Código TISS")).toHaveValue("");
    expect(screen.getByText("Cobrança indevida")).toBeInTheDocument();
  });

  it("habilita em lote os motivos selecionados e limpa a seleção após salvar", async () => {
    render(<TissGlosaReasonsPage />);

    fireEvent.click(
      screen.getByRole("checkbox", { name: "Selecionar motivo 1005 - Atendimento anterior" }),
    );
    expect(screen.getByText("1 selecionado(s)")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Habilitar selecionados" }));

    await waitFor(() => expect(mocks.setEnabled).toHaveBeenCalledWith([4], true));
    await waitFor(() => expect(screen.getByText("0 selecionado(s)")).toBeInTheDocument());
  });

  it("configura individualmente e em lote quando o parecer é obrigatório", async () => {
    render(<TissGlosaReasonsPage />);

    fireEvent.click(screen.getByRole("checkbox", { name: "Obriga parecer: Atendimento anterior" }));
    expect(mocks.setRequiresOpinion).toHaveBeenCalledWith([4], true);

    fireEvent.click(
      screen.getByRole("checkbox", { name: "Selecionar motivo 1005 - Atendimento anterior" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Dispensar parecer selecionados" }));
    expect(mocks.setRequiresOpinion).toHaveBeenLastCalledWith([4], false);
  });

  it("atualiza individualmente e permite selecionar todos os registros visíveis", () => {
    render(<TissGlosaReasonsPage />);

    const rowSelection = screen.getByRole("checkbox", {
      name: "Selecionar motivo 1005 - Atendimento anterior",
    });
    fireEvent.click(rowSelection);
    const selectVisible = screen.getByRole("checkbox", { name: "Selecionar motivos visíveis" });
    expect(selectVisible.indeterminate).toBe(true);
    fireEvent.click(selectVisible);
    expect(screen.getByText("2 selecionado(s)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox", { name: "Habilitado: Atendimento anterior" }));
    expect(mocks.setEnabled).toHaveBeenCalledWith([4], true);
  });

  it("filtra por descrição e situação de habilitação", () => {
    render(<TissGlosaReasonsPage />);

    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "indevida" } });
    expect(screen.getByText("Cobrança indevida")).toBeInTheDocument();
    expect(screen.queryByText("Atendimento anterior")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Habilitação"), { target: { value: "disabled" } });
    expect(screen.getByText("Nenhum motivo corresponde aos filtros.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "" } });
    expect(screen.getByText("Atendimento anterior")).toBeInTheDocument();
  });

  it("exibe erros com repetição e mensagens para catálogo vazio", () => {
    mocks.useTissGlosaReasonsCatalog.mockReturnValue({
      catalog: [],
      loading: true,
      saving: false,
      error: "Oracle indisponível",
      feedback: "",
      loadCatalog: mocks.loadCatalog,
      setEnabled: mocks.setEnabled,
      setRequiresOpinion: mocks.setRequiresOpinion,
    });
    const { rerender } = render(<TissGlosaReasonsPage />);

    expect(screen.getByRole("status")).toHaveTextContent("Carregando motivos TISS");
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(mocks.loadCatalog).toHaveBeenCalledWith();

    mocks.useTissGlosaReasonsCatalog.mockReturnValue({
      catalog: [],
      loading: false,
      saving: false,
      error: "",
      feedback: "",
      loadCatalog: mocks.loadCatalog,
      setEnabled: mocks.setEnabled,
      setRequiresOpinion: mocks.setRequiresOpinion,
    });
    rerender(<TissGlosaReasonsPage />);
    expect(screen.getByText("Nenhum motivo encontrado para a versão TISS atual.")).toBeVisible();
  });
});
