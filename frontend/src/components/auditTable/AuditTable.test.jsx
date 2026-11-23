import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AuditTable from "./AuditTable";
import {
  searchAudits,
  searchBeneficiaries,
  searchProviders,
} from "../../services/audit/listing/auditSearchService";
import { getAuditTablePreference } from "../../services/audit/preferences/auditTablePreferencesService";
import { clearStartAnalysisDecision } from "../../services/audit/workflow/auditEditabilityService";
import { getAvailableAuditCriteria } from "../../services/admin/catalogs/auditCriteriaService";

const longWait = { timeout: 10_000 };
const getMultiSortButton = () => screen.getByRole("button", { name: "Ordenação múltipla" });
const getFirstPageSummary = () => screen.getByText("Exibindo 1–10 de 12 resultados");

vi.mock("../../services/audit/workflow/auditEditabilityService", () => ({
  clearStartAnalysisDecision: vi.fn().mockResolvedValue({}),
}));

vi.mock("../../services/audit/listing/auditSearchService", () => ({
  searchAudits: vi.fn(),
  searchBeneficiaries: vi.fn(),
  searchProviders: vi.fn(),
}));

vi.mock("../../services/audit/workflow/responsibleGroupsService", () => ({
  getResponsibleGroups: vi.fn().mockResolvedValue([]),
}));

vi.mock("../../services/audit/preferences/auditTablePreferencesService", () => ({
  getAuditTablePreference: vi.fn(),
}));

vi.mock("../../services/admin/catalogs/auditCriteriaService", () => ({
  getAvailableAuditCriteria: vi.fn(),
}));

beforeEach(() => {
  globalThis.applicationState.clear();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  searchAudits.mockResolvedValue({ audits: [] });
  searchBeneficiaries.mockResolvedValue([]);
  searchProviders.mockResolvedValue([]);
  getAuditTablePreference.mockResolvedValue({ source: "system", found: false });
  getAvailableAuditCriteria.mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  globalThis.applicationState.clear();
});

function createDataTransfer() {
  const values = {};
  return {
    effectAllowed: "",
    dropEffect: "",
    setData: (type, value) => {
      values[type] = value;
    },
    getData: (type) => values[type] ?? "",
  };
}

describe("AuditTable", () => {
  it.each([false, true])(
    "abre a análise após selecionar e clicar novamente, sem duplicar a abertura: falha na preparação %s",
    async (failure) => {
      const audit = {
        nrSeqAnalise: 9885,
        status: "Em auditoria",
        provider: "Hospital A",
        beneficiary: "Maria",
        previousAttendances: [
          {
            guideNumber: "G-101",
            attendanceDate: "12/11/2026",
            intervalDays: 5,
            analysisNumber: 501,
          },
        ],
      };
      globalThis.applicationState.set(
        "auditTableSearchState:v3",
        JSON.stringify({ audits: [audit], transactionId: 123, filters: {} }),
      );
      let finish;
      clearStartAnalysisDecision.mockReturnValueOnce(
        new Promise((resolve, reject) => {
          finish = () => (failure ? reject(new Error("preparação indisponível")) : resolve({}));
        }),
      );
      vi.spyOn(console, "error").mockImplementation(() => {});
      render(
        <MemoryRouter>
          <Routes>
            <Route path="/" element={<AuditTable />} />
            <Route path="/audits/:auditNumber" element={<p>Auditoria aberta</p>} />
          </Routes>
        </MemoryRouter>,
      );
      const row = screen.getByRole("cell", { name: "9885" }).closest("tr");
      fireEvent.click(row);
      fireEvent.click(row);
      fireEvent.click(row);
      expect(clearStartAnalysisDecision).toHaveBeenCalledTimes(1);
      await act(async () => finish());
      expect(await screen.findByText("Auditoria aberta")).toBeInTheDocument();
      expect(JSON.parse(globalThis.applicationState.get("selectedAudit"))).toMatchObject({
        nrSeqAnalise: 9885,
        previousAttendances: audit.previousAttendances,
      });
      expect(
        JSON.parse(globalThis.applicationState.get("auditTableSearchState:v3")).audits,
      ).toEqual([audit]);
    },
  );

  it("refaz a pesquisa ao voltar do fluxo usando os filtros já aplicados", async () => {
    globalThis.applicationState.set(
      "auditTableSearchState:v3",
      JSON.stringify({
        audits: [{ nrSeqAnalise: 3702, status: "Em análise médica" }],
        currentPage: 2,
        filters: { numeroAuditoria: "3702", dataPesquisa: "0" },
        itemsPerPage: 25,
        searchId: "pesquisa-anterior",
        serverPaginated: true,
      }),
    );
    searchAudits.mockResolvedValue({
      audits: [],
      searchId: "pesquisa-atualizada",
      serverPaginated: true,
      totalCount: 0,
    });

    render(
      <MemoryRouter initialEntries={[{ pathname: "/", state: { refreshAuditSearch: true } }]}>
        <Routes>
          <Route path="/" element={<AuditTable />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() =>
      expect(searchAudits).toHaveBeenCalledWith(
        expect.objectContaining({
          nr_seq_analise: 3702,
          page_number: 1,
          page_size: 25,
          page_only: false,
        }),
      ),
    );
  });

  it("usa o mesmo padrão visual do botão de legendas nas opções da tabela", () => {
    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    for (const label of ["Organizar colunas", "Ordenação múltipla", "Mostrar legendas"]) {
      expect(screen.getByRole("button", { name: label })).toHaveClass("standard-button");
    }
  });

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
    globalThis.applicationState.set(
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

  it("aplica a nova ordem das colunas e mantém Status no início", async () => {
    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Organizar colunas" })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Organizar colunas" }));
    fireEvent.click(screen.getByRole("option", { name: "Responsável" }));
    fireEvent.click(screen.getByRole("button", { name: "Mover coluna para cima" }));
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));

    const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);
    expect(headers.slice(0, 3)).toEqual(["Status", "Responsável", "Número"]);
  });

  it("reordena pelo cabeçalho e move junto os dados da coluna", async () => {
    searchAudits.mockResolvedValueOnce({
      audits: [
        {
          nrSeqAnalise: 9145,
          status: "Em auditoria",
          responsible: "Auditor Teste",
          group: "Grupo Teste",
          providerCode: "27014",
          provider: "Prestador Teste",
        },
      ],
    });

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByRole("button", { name: "Pesquisar" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));
    await waitFor(() => expect(document.querySelectorAll(".audit-table tbody tr")).toHaveLength(1));

    const statusHeader = screen.getAllByRole("columnheader")[0];
    const headersByLabel = () =>
      new Map(
        screen.getAllByRole("columnheader").map((header) => [header.textContent.trim(), header]),
      );
    const headers = headersByLabel();
    const dataTransfer = createDataTransfer();

    expect(statusHeader).toHaveAttribute("draggable", "false");
    expect(headers.has("Cód. prestador")).toBe(true);
    fireEvent.dragStart(headers.get("Prestador"), { dataTransfer });
    fireEvent.dragOver(headers.get("Grupo responsável"), { dataTransfer });
    fireEvent.drop(headers.get("Grupo responsável"), { dataTransfer });

    await waitFor(() => {
      const reorderedHeaders = screen
        .getAllByRole("columnheader")
        .map((header) => header.textContent.trim());
      expect(reorderedHeaders.indexOf("Prestador")).toBeLessThan(
        reorderedHeaders.indexOf("Grupo responsável"),
      );
    });

    const reorderedHeaders = screen
      .getAllByRole("columnheader")
      .map((header) => header.textContent.trim());
    const providerCellIndex = reorderedHeaders.indexOf("Prestador");
    const providerCodeCellIndex = reorderedHeaders.indexOf("Cód. prestador");
    const groupCellIndex = reorderedHeaders.indexOf("Grupo responsável");
    const row = document.querySelector(".audit-table tbody tr");
    expect(row.cells[providerCodeCellIndex]).toHaveTextContent("27014");
    expect(row.cells[providerCellIndex]).toHaveTextContent("Prestador Teste");
    expect(row.cells[groupCellIndex]).toHaveTextContent("Grupo Teste");
    expect(reorderedHeaders[0]).toBe("Status");
  });

  it("aplica os critérios de ordenação antes da paginação e pede confirmação ao ocultar uma coluna ordenada", async () => {
    searchAudits.mockResolvedValueOnce({
      audits: [
        { nrSeqAnalise: 105, status: "Em auditoria", provider: "Zulu" },
        { nrSeqAnalise: 106, status: "Em auditoria", provider: "Alpha" },
      ],
    });

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    await waitFor(() => expect(getMultiSortButton()).toBeEnabled(), longWait);
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));
    await waitFor(() => expect(screen.getAllByRole("row")).toHaveLength(3));

    fireEvent.click(screen.getByRole("button", { name: "Ordenação múltipla" }));
    const availableColumns = screen.getByRole("listbox", { name: "Colunas visíveis" });
    fireEvent.click(within(availableColumns).getByRole("option", { name: "Prestador" }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar critério" }));
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));

    expect(document.querySelector('[data-column-id="provider"]')).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
    expect(
      within(document.querySelector('[data-column-id="provider"]')).getByRole("img", {
        name: "Prioridade 1, crescente",
      }),
    ).toBeInTheDocument();

    const tableRows = document.querySelectorAll(".audit-table tbody tr");
    expect(tableRows[0].cells[1]).toHaveTextContent("106");
    expect(tableRows[1].cells[1]).toHaveTextContent("105");

    fireEvent.click(screen.getByRole("button", { name: "Organizar colunas" }));
    fireEvent.click(screen.getByRole("option", { name: "Prestador" }));
    fireEvent.click(screen.getByRole("button", { name: "Ocultar coluna" }));
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));

    expect(
      await screen.findByRole(
        "alertdialog",
        { name: "Colunas usadas na ordenação" },
        { timeout: 10_000 },
      ),
    ).toHaveTextContent(/Prestador.*removidos da ordenação atual/);
    fireEvent.click(screen.getByRole("button", { name: "Ocultar e remover critérios" }));

    expect(screen.queryByRole("columnheader", { name: "Prestador" })).not.toBeInTheDocument();
    const rowsAfterHide = document.querySelectorAll(".audit-table tbody tr");
    expect(rowsAfterHide[0].cells[1]).toHaveTextContent("105");
    expect(rowsAfterHide[1].cells[1]).toHaveTextContent("106");
  }, 30_000);

  it("ordena todos os resultados antes de paginar e retorna à primeira página quando os critérios mudam", async () => {
    searchAudits.mockResolvedValueOnce({
      audits: Array.from({ length: 12 }, (_, index) => ({
        nrSeqAnalise: index + 1,
        status: "Em auditoria",
        provider: index === 11 ? "A Hospital" : "Z" + String(index + 1).padStart(2, "0"),
      })),
    });

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    await waitFor(() => expect(getMultiSortButton()).toBeEnabled(), longWait);
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));
    await waitFor(() => expect(getFirstPageSummary()).toBeInTheDocument(), longWait);
    fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
    expect(screen.getByText("Exibindo 11–12 de 12 resultados")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Ordenação múltipla" }));
    const availableColumns = screen.getByRole("listbox", { name: "Colunas visíveis" });
    fireEvent.click(within(availableColumns).getByRole("option", { name: "Prestador" }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar critério" }));
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));

    await waitFor(() => expect(getFirstPageSummary()).toBeInTheDocument(), longWait);
    const firstDataRow = document.querySelector(".audit-table tbody tr");
    expect(firstDataRow.cells[1]).toHaveTextContent("12");
  }, 30_000);

  it("mantém a largura redimensionada vinculada à coluna", () => {
    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    fireEvent.pointerDown(screen.getByRole("button", { name: "Redimensionar coluna Número" }), {
      clientX: 100,
      pointerId: 1,
    });
    fireEvent.pointerMove(window, { clientX: 200, pointerId: 1 });
    fireEvent.pointerUp(window, { pointerId: 1 });

    const numberColumn = document.querySelectorAll(".audit-table colgroup col")[1];
    expect(numberColumn).toHaveStyle({ width: "175px" });
    expect(document.querySelector(".audit-table")).toHaveClass("audit-table-fixed-layout");
  });

  it("permite reduzir uma coluna somente até a largura mínima fixa", () => {
    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    fireEvent.pointerDown(screen.getByRole("button", { name: "Redimensionar coluna Número" }), {
      clientX: 100,
      pointerId: 1,
    });
    fireEvent.pointerMove(window, { clientX: 0, pointerId: 1 });
    fireEvent.pointerUp(window, { pointerId: 1 });

    const numberColumn = document.querySelectorAll(".audit-table colgroup col")[1];
    expect(numberColumn).toHaveStyle({ width: "75px" });
  });
});
