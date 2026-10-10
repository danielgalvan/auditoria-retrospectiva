import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getDiscountReasonCatalog,
  updateDiscountReason,
  updateDiscountReasonsBulk,
} from "../../services/admin/catalogs/discountReasonsCatalogService";
import {
  getCatalogFilterPreference,
  saveCatalogFilterPreference,
} from "../../services/admin/catalogs/catalogFilterPreferencesService";
import DiscountReasonsPage from "./DiscountReasonsPage";
import ReleaseReasonsPage from "./ReleaseReasonsPage";

vi.mock("../../services/admin/catalogs/discountReasonsCatalogService", () => ({
  getDiscountReasonCatalog: vi.fn(),
  updateDiscountReason: vi.fn(),
  updateDiscountReasonsBulk: vi.fn(),
}));

vi.mock("../../services/admin/catalogs/catalogFilterPreferencesService", () => ({
  getCatalogFilterPreference: vi.fn(),
  saveCatalogFilterPreference: vi.fn(),
}));

const catalog = [
  {
    sequence: 10,
    description: "Consulta sem indicação clínica",
    opinion: "Informe a indicação clínica.",
    active: false,
    requiresOpinion: false,
    updatedBy: null,
    updatedAt: null,
  },
  {
    sequence: 20,
    description: "Material sem autorização",
    opinion: "",
    active: true,
    requiresOpinion: true,
    updatedBy: "T3590",
    updatedAt: "2026-09-28T13:45:00",
  },
];

function renderPage(path = "/cadastros/motivos-glosa") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/cadastros/motivos-glosa" element={<DiscountReasonsPage />} />
        <Route path="/cadastros/motivos-glosa/:motiveSequence" element={<DiscountReasonsPage />} />
        <Route
          path="/cadastros/motivos-liberacao"
          element={<DiscountReasonsPage motiveType="S" />}
        />
        <Route
          path="/cadastros/motivos-liberacao/:motiveSequence"
          element={<DiscountReasonsPage motiveType="S" />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  getDiscountReasonCatalog.mockResolvedValue(catalog);
  updateDiscountReason.mockResolvedValue({ sequence: 10 });
  updateDiscountReasonsBulk.mockResolvedValue({ updatedCount: 2 });
  getCatalogFilterPreference.mockResolvedValue({ found: false, filters: null });
  saveCatalogFilterPreference.mockResolvedValue({ saved: true });
});

afterEach(() => cleanup());

describe("DiscountReasonsPage", () => {
  it("carrega o catálogo de glosas e filtra por descrição", async () => {
    renderPage();

    expect(await screen.findByText("Consulta sem indicação clínica")).toBeInTheDocument();
    expect(getDiscountReasonCatalog).toHaveBeenCalledWith("N");

    fireEvent.change(screen.getByRole("searchbox", { name: "Filtrar" }), {
      target: { value: "material" },
    });
    expect(screen.getByText("Material sem autorização")).toBeInTheDocument();
    expect(screen.queryByText("Consulta sem indicação clínica")).not.toBeInTheDocument();
  });

  it("salva situação, obrigatoriedade e parecer no detalhe do motivo selecionado", async () => {
    renderPage();
    await screen.findByText("Consulta sem indicação clínica");

    expect(screen.getByRole("button", { name: "Detalhe" })).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar motivo 10" }));
    fireEvent.click(screen.getByRole("button", { name: "Detalhe" }));

    const detailHeading = await screen.findByRole("heading", {
      name: "Motivos de Glosa — Detalhe",
    });
    expect(detailHeading).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Ativo na interface" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Obriga parecer" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Parecer padrão do Tasy" }), {
      target: { value: "Parecer revisado" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(updateDiscountReason).toHaveBeenCalledWith("N", 10, {
        active: true,
        requires_opinion: true,
        opinion: "Parecer revisado",
      }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("Motivo 10 atualizado.");
  });

  it("aplica alterações em lote aos motivos selecionados", async () => {
    renderPage();
    await screen.findByText("Consulta sem indicação clínica");

    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar motivo 10" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar motivo 20" }));
    const controls = screen.getAllByRole("combobox");
    fireEvent.change(controls[2], { target: { value: "active" } });
    fireEvent.change(controls[3], { target: { value: "required" } });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar aos selecionados" }));

    await waitFor(() =>
      expect(updateDiscountReasonsBulk).toHaveBeenCalledWith("N", [10, 20], {
        active: true,
        requires_opinion: true,
      }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("2 motivo(s) atualizado(s).");
    expect(screen.getByText("0 selecionado(s)")).toBeInTheDocument();
  });

  it("altera a situação e a obrigatoriedade direto na grade", async () => {
    renderPage();
    await screen.findByText("Consulta sem indicação clínica");

    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Ativo na interface: Consulta sem indicação clínica",
      }),
    );
    await waitFor(() =>
      expect(updateDiscountReason).toHaveBeenLastCalledWith("N", 10, {
        active: true,
        requires_opinion: false,
      }),
    );

    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Obriga parecer: Consulta sem indicação clínica",
      }),
    );
    await waitFor(() =>
      expect(updateDiscountReason).toHaveBeenLastCalledWith("N", 10, {
        active: false,
        requires_opinion: true,
      }),
    );
  });

  it("mantém a seleção e exibe erro se a atualização em lote falhar", async () => {
    updateDiscountReasonsBulk.mockRejectedValueOnce(new Error("Falha no Tasy."));
    renderPage();
    await screen.findByText("Consulta sem indicação clínica");

    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar motivo 10" }));
    fireEvent.change(screen.getAllByRole("combobox")[2], {
      target: { value: "inactive" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar aos selecionados" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Falha no Tasy.");
    expect(screen.getByText("1 selecionado(s)")).toBeInTheDocument();
  });

  it("aplica filtros por situação e parecer, e informa quando nada corresponde", async () => {
    renderPage();
    await screen.findByText("Consulta sem indicação clínica");

    fireEvent.change(screen.getAllByRole("combobox")[0], {
      target: { value: "inactive" },
    });
    expect(screen.getByText("Consulta sem indicação clínica")).toBeInTheDocument();
    expect(screen.queryByText("Material sem autorização")).not.toBeInTheDocument();

    fireEvent.change(screen.getAllByRole("combobox")[1], {
      target: { value: "required" },
    });
    expect(screen.getByText("Nenhum motivo corresponde aos filtros.")).toBeInTheDocument();
  });

  it("mostra o detalhe do motivo e permite voltar; identifica código ausente", async () => {
    const { unmount } = renderPage("/cadastros/motivos-glosa/20");
    expect(
      await screen.findByRole("heading", { name: "Motivos de Glosa — Detalhe" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Última alteração: T3590/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(await screen.findByRole("heading", { name: "Motivos de Glosa" })).toBeInTheDocument();

    unmount();
    renderPage("/cadastros/motivos-glosa/999");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Motivo não encontrado no catálogo ativo do Tasy.",
    );
  });

  it("carrega motivos S através da rota dedicada de liberação", async () => {
    render(
      <MemoryRouter>
        <ReleaseReasonsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Consulta sem indicação clínica")).toBeInTheDocument();
    expect(getDiscountReasonCatalog).toHaveBeenCalledWith("S");
  });

  it("carrega o tipo S e oferece nova tentativa quando o catálogo falha", async () => {
    getDiscountReasonCatalog
      .mockRejectedValueOnce(new Error("Falha ao consultar o Tasy."))
      .mockResolvedValueOnce(catalog);
    renderPage("/cadastros/motivos-liberacao");

    expect(await screen.findByRole("alert")).toHaveTextContent("Falha ao consultar o Tasy.");
    expect(getDiscountReasonCatalog).toHaveBeenCalledWith("S");
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("Consulta sem indicação clínica")).toBeInTheDocument();
    expect(getDiscountReasonCatalog).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("heading", { name: "Motivos para Liberação" })).toBeInTheDocument();
  });
});
