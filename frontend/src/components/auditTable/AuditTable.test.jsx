import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import AuditTable from "./AuditTable";
import { searchAudits } from "../../services/auditSearchService";

vi.mock("../../services/auditSearchService", () => ({
  searchAudits: vi.fn(),
  searchBeneficiaries: vi.fn(),
  searchProviders: vi.fn(),
}));

vi.mock("../../services/responsibleGroupsService", () => ({
  getResponsibleGroups: vi.fn().mockResolvedValue([]),
}));

afterEach(() => cleanup());

describe("AuditTable", () => {
  it("exibe as legendas, incluindo os status de etapa da auditoria técnica", () => {
    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Mostrar legendas" }));

    expect(screen.getAllByText("Auditoria técnica finalizada")).not.toHaveLength(0);
    expect(screen.getAllByText("Em etapa anterior à auditoria técnica")).not.toHaveLength(0);
  });

  it("bloqueia novas pesquisas enquanto a consulta está em andamento", async () => {
    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    let resolveSearch;
    searchAudits.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSearch = resolve;
        }),
    );

    fireEvent.change(screen.getByLabelText("Tipo"), {
      target: { value: "3" },
    });
    fireEvent.change(screen.getByLabelText(/Situação de análise/), {
      target: { value: "1" },
    });
    fireEvent.click(screen.getByLabelText("Em auditoria"));
    fireEvent.change(screen.getByLabelText(/Tipo beneficiário/), {
      target: { value: "interchange" },
    });
    fireEvent.change(screen.getByLabelText("Valor para pesquisa"), {
      target: { value: "releasedValue" },
    });
    fireEvent.change(screen.getByLabelText("De"), {
      target: { value: "10,50" },
    });
    fireEvent.change(screen.getByPlaceholderText("Ex: 5.000,00"), {
      target: { value: "20,00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    expect(screen.getByRole("button", { name: "Pesquisando…" })).toBeDisabled();
    expect(searchAudits).toHaveBeenCalledWith(
      expect.objectContaining({
        date_filter: "1",
        guide_type: "3",
        analysis_situation: 1,
        include_pre_technical_stage: false,
        analysis_origin_scope: "interchange",
        status_codes: ["A"],
        value_filter: "releasedValue",
        amount_from: 10.5,
        amount_to: 20,
        nr_seq_analise: null,
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Pesquisando…" }));
    expect(searchAudits).toHaveBeenCalledTimes(1);

    resolveSearch({ audits: [] });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Abrir filtros" })).toBeEnabled(),
    );
  });

  it("envia a carteirinha completa sem convertê-la para número", async () => {
    searchAudits.mockResolvedValueOnce({ audits: [] });

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Nº carteirinha"), {
      target: { value: "00320000051987210" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchAudits).toHaveBeenLastCalledWith(
      expect.objectContaining({ beneficiary_code: "00320000051987210" }),
    );
  });

  it("filtra pelo prazo da análise usando a nova opção de data", async () => {
    searchAudits.mockResolvedValueOnce({ audits: [] });

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Data para pesquisa"), {
      target: { value: "5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchAudits).toHaveBeenLastCalledWith(expect.objectContaining({ date_filter: "5" }));
  });

  it("permite selecionar várias situações sem incluir a etapa técnica como situação comum", async () => {
    searchAudits.mockResolvedValueOnce({ audits: [] });

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText("Todas", { selector: "summary" }));
    fireEvent.click(screen.getByLabelText("Em auditoria"));
    fireEvent.click(screen.getByLabelText("Aguardando auditoria"));

    expect(screen.getByText("2 selecionadas", { selector: "summary" })).toBeInTheDocument();
    expect(
      screen.queryByLabelText("Em etapa anterior à auditoria técnica"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchAudits).toHaveBeenLastCalledWith(
      expect.objectContaining({ status_codes: ["A", "G"] }),
    );
  });

  it("envia a opção Usuário gestor ao pesquisar", async () => {
    searchAudits.mockResolvedValueOnce({ audits: [] });

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByLabelText("Usuário gestor"));
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchAudits).toHaveBeenLastCalledWith(
      expect.objectContaining({ include_pre_technical_stage: true }),
    );
  });
});
