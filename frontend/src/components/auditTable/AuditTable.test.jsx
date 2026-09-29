import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AuditTable from "./AuditTable";
import {
  searchAudits,
  searchBeneficiaries,
  searchProviders,
} from "../../services/auditSearchService";
import { getResponsibleGroups } from "../../services/responsibleGroupsService";

vi.mock("../../services/auditSearchService", () => ({
  searchAudits: vi.fn(),
  searchBeneficiaries: vi.fn(),
  searchProviders: vi.fn(),
}));

vi.mock("../../services/responsibleGroupsService", () => ({
  getResponsibleGroups: vi.fn().mockResolvedValue([]),
}));

beforeEach(() => {
  sessionStorage.clear();
  vi.clearAllMocks();
  searchAudits.mockResolvedValue({ audits: [] });
  searchBeneficiaries.mockResolvedValue([]);
  searchProviders.mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  sessionStorage.clear();
});

describe("AuditTable", () => {
  it("oferece calculado, glosado e liberado no filtro de valores", () => {
    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    const valueFilter = screen.getByLabelText("Valor para pesquisa");

    expect(valueFilter).toContainElement(screen.getByRole("option", { name: "Valor calculado" }));
    expect(valueFilter).toContainElement(screen.getByRole("option", { name: "Valor glosado" }));
    expect(valueFilter).toContainElement(screen.getByRole("option", { name: "Valor liberado" }));
    expect(screen.queryByRole("option", { name: "Valor apresentado" })).not.toBeInTheDocument();
  });

  it("não reutiliza um código interno de prestador salvo por uma versão anterior", () => {
    sessionStorage.setItem(
      "auditTableSearchState:v2",
      JSON.stringify({ filters: { codPrestador: "161", prestador: "Hospital Xv Ltda" } }),
    );

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    expect(screen.getByLabelText("Cód. prestador")).toHaveValue("");
  });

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

  it("mapeia os campos de identificação, lote, protocolo e guia operadora", async () => {
    searchAudits.mockResolvedValueOnce({ audits: [] });

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Nº auditoria"), {
      target: { value: "9876" },
    });
    fireEvent.change(screen.getByLabelText("Número do lote"), {
      target: { value: "772" },
    });
    fireEvent.change(screen.getByLabelText("Protocolo do lote"), {
      target: { value: "1001" },
    });
    fireEvent.change(screen.getByLabelText("Nº guia (operadora)"), {
      target: { value: "220" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchAudits).toHaveBeenLastCalledWith(
      expect.objectContaining({
        nr_seq_analise: 9876,
        batch_number: 772,
        batch_protocol: 1001,
        operator_guide: "220",
      }),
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

  it("não exibe o antigo filtro Usuário gestor nem envia papel na pesquisa", async () => {
    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    expect(screen.queryByLabelText("Usuário gestor")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchAudits.mock.calls.at(-1)[0]).not.toHaveProperty("include_pre_technical_stage");
    expect(searchAudits.mock.calls.at(-1)[0]).not.toHaveProperty("is_management_profile");
  });

  it("filtra grupos pelas opções de papel e pesquisa pelo grupo escolhido", async () => {
    getResponsibleGroups.mockResolvedValueOnce([
      { id: 151, name: "Grupo de Gestão", role: "G" },
      { id: 152, name: "Grupo de Enfermagem", role: "E" },
      { id: 153, name: "Grupo sem papel", role: null },
    ]);

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    const groupFilter = screen.getByLabelText("Grupo auditor");
    const roleFilter = screen.getByLabelText("Papel do grupo");
    expect(roleFilter).toContainElement(screen.getByRole("option", { name: "Todos" }));
    expect(roleFilter).toContainElement(screen.getByRole("option", { name: "Gestão" }));
    expect(roleFilter).toContainElement(screen.getByRole("option", { name: "Enfermagem" }));
    expect(roleFilter).toContainElement(screen.getByRole("option", { name: "Médica" }));
    expect(roleFilter).toContainElement(screen.getByRole("option", { name: "Sem grupo atual" }));
    expect(roleFilter).toContainElement(screen.getByRole("option", { name: "Outros Grupos" }));
    await waitFor(() =>
      expect(screen.getByRole("option", { name: "Grupo de Gestão" })).toBeInTheDocument(),
    );
    expect(screen.getByRole("option", { name: "Grupo sem papel" })).toBeInTheDocument();

    fireEvent.change(roleFilter, { target: { value: "E" } });

    expect(screen.getByRole("option", { name: "Grupo de Enfermagem" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Grupo de Gestão" })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Grupo sem papel" })).not.toBeInTheDocument();

    fireEvent.change(groupFilter, { target: { value: "152" } });
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchAudits).toHaveBeenLastCalledWith(
      expect.objectContaining({ responsible_group: 152, group_role: "E" }),
    );
    expect(await screen.findByText("Grupo auditor:")).toBeInTheDocument();
    expect(await screen.findByText("Grupo de Enfermagem")).toBeInTheDocument();
  });

  it("pesquisa todos os grupos quando há papel selecionado sem grupo específico", async () => {
    searchAudits.mockResolvedValueOnce({ audits: [] });

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Papel do grupo"), {
      target: { value: "G" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchAudits).toHaveBeenLastCalledWith(
      expect.objectContaining({ responsible_group: null, group_role: "G" }),
    );
  });

  it("limpa o grupo atual quando o papel selecionado muda", async () => {
    getResponsibleGroups.mockResolvedValueOnce([
      { id: 151, name: "Grupo de Gestão", role: "G" },
      { id: 152, name: "Grupo de Enfermagem", role: "E" },
    ]);

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    const groupFilter = screen.getByLabelText("Grupo auditor");
    await waitFor(() =>
      expect(screen.getByRole("option", { name: "Grupo de Gestão" })).toBeInTheDocument(),
    );
    fireEvent.change(groupFilter, { target: { value: "151" } });
    fireEvent.change(screen.getByLabelText("Papel do grupo"), {
      target: { value: "E" },
    });

    expect(groupFilter).toHaveValue("");
  });

  it("filtra auditorias sem grupo atual e desabilita o filtro de grupo", async () => {
    searchAudits.mockResolvedValueOnce({ audits: [] });

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    const roleFilter = screen.getByLabelText("Papel do grupo");
    const groupFilter = screen.getByLabelText("Grupo auditor");
    fireEvent.change(roleFilter, { target: { value: "N" } });

    expect(groupFilter).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchAudits).toHaveBeenLastCalledWith(
      expect.objectContaining({ responsible_group: null, group_role: "N" }),
    );
  });

  it("filtra outros grupos e desabilita a seleção de um grupo específico", async () => {
    searchAudits.mockResolvedValueOnce({ audits: [] });

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    const groupFilter = screen.getByLabelText("Grupo auditor");
    fireEvent.change(screen.getByLabelText("Papel do grupo"), {
      target: { value: "O" },
    });

    expect(groupFilter).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchAudits).toHaveBeenLastCalledWith(
      expect.objectContaining({ responsible_group: null, group_role: "O" }),
    );
  });

  it("associa os códigos selecionados de prestador e beneficiário à pesquisa", async () => {
    searchProviders.mockResolvedValueOnce([
      { id: "27014", code: "27014", name: "Hospital Central" },
    ]);
    searchBeneficiaries.mockResolvedValueOnce([
      { id: "00320000051987210", name: "Maria da Silva" },
    ]);

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    vi.useFakeTimers();
    fireEvent.change(screen.getByLabelText("Prestador"), {
      target: { value: "Hospital" },
    });
    await act(async () => vi.advanceTimersByTimeAsync(300));
    fireEvent.click(screen.getByRole("option", { name: "Hospital Central (27014)" }));

    fireEvent.change(screen.getByLabelText("Beneficiário"), {
      target: { value: "Maria" },
    });
    await act(async () => vi.advanceTimersByTimeAsync(300));
    fireEvent.click(screen.getByRole("option", { name: "Maria da Silva (00320000051987210)" }));
    vi.useRealTimers();

    expect(screen.getByLabelText("Cód. prestador")).toHaveValue("27014");
    expect(screen.getByLabelText("Nº carteirinha")).toHaveValue("00320000051987210");

    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchProviders).toHaveBeenCalledWith("Hospital");
    expect(searchBeneficiaries).toHaveBeenCalledWith("Maria");
    expect(searchAudits).toHaveBeenLastCalledWith(
      expect.objectContaining({
        provider_code: "27014",
        beneficiary_code: "00320000051987210",
      }),
    );
  });

  it("limpa os códigos vinculados quando o nome de prestador ou beneficiário é alterado", async () => {
    searchProviders.mockResolvedValueOnce([
      { id: "27014", code: "27014", name: "Hospital Central" },
    ]);
    searchBeneficiaries.mockResolvedValueOnce([{ id: "456", name: "Maria da Silva" }]);

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    vi.useFakeTimers();
    fireEvent.change(screen.getByLabelText("Prestador"), {
      target: { value: "Hospital" },
    });
    await act(async () => vi.advanceTimersByTimeAsync(300));
    fireEvent.click(screen.getByRole("option", { name: "Hospital Central (27014)" }));
    fireEvent.change(screen.getByLabelText("Beneficiário"), {
      target: { value: "Maria" },
    });
    await act(async () => vi.advanceTimersByTimeAsync(300));
    fireEvent.click(screen.getByRole("option", { name: "Maria da Silva (456)" }));

    fireEvent.change(screen.getByLabelText("Prestador"), {
      target: { value: "Outro prestador" },
    });
    fireEvent.change(screen.getByLabelText("Beneficiário"), {
      target: { value: "Outra pessoa" },
    });
    vi.useRealTimers();

    expect(screen.getByLabelText("Cód. prestador")).toHaveValue("");
    expect(screen.getByLabelText("Nº carteirinha")).toHaveValue("");

    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchAudits).toHaveBeenLastCalledWith(
      expect.objectContaining({ provider_code: null, beneficiary_code: null }),
    );
  });

  it("envia os limites do intervalo de datas e o tipo de data escolhido", async () => {
    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Data para pesquisa"), {
      target: { value: "4" },
    });
    fireEvent.change(screen.getByLabelText("Período de pesquisa de"), {
      target: { value: "2026-09-01" },
    });
    fireEvent.change(screen.getByLabelText("Até", { selector: 'input[type="date"]' }), {
      target: { value: "2026-09-28" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchAudits).toHaveBeenLastCalledWith(
      expect.objectContaining({
        date_filter: "4",
        date_from: "2026-09-01",
        date_to: "2026-09-28",
      }),
    );
    expect(
      await screen.findByTitle("Data para pesquisa: Data recebimento protocolo"),
    ).toBeInTheDocument();
  });

  it("limpa o intervalo de datas e envia valores nulos ao selecionar Nenhuma", async () => {
    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Data para pesquisa"), {
      target: { value: "1" },
    });
    fireEvent.change(screen.getByLabelText("Período de pesquisa de"), {
      target: { value: "2026-09-01" },
    });
    fireEvent.change(screen.getByLabelText("Até", { selector: 'input[type="date"]' }), {
      target: { value: "2026-09-28" },
    });
    fireEvent.change(screen.getByLabelText("Data para pesquisa"), {
      target: { value: "0" },
    });

    expect(screen.getByLabelText("Período de pesquisa de")).toHaveValue("");
    expect(screen.getByLabelText("Até", { selector: 'input[type="date"]' })).toHaveValue("");

    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    await waitFor(() => expect(searchAudits).toHaveBeenCalled());
    expect(searchAudits).toHaveBeenLastCalledWith(
      expect.objectContaining({ date_filter: "0", date_from: null, date_to: null }),
    );
  });
});
