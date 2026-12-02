import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AuditTable from "./AuditTable";
import {
  searchAudits,
  searchBeneficiaries,
  searchProviders,
  searchSecondConsultationAudits,
} from "../../services/audit/listing/auditSearchService";
import { getAuditTablePreference } from "../../services/audit/preferences/auditTablePreferencesService";
import { clearStartAnalysisDecision } from "../../services/audit/workflow/auditEditabilityService";
import { getAvailableAuditCriteria } from "../../services/admin/catalogs/auditCriteriaService";
import {
  previewSecondConsultationBatch,
  startSecondConsultationBatch,
} from "../../services/audit/listing/secondConsultationBatchService";

const longWait = { timeout: 10_000 };
const getMultiSortButton = () => screen.getByRole("button", { name: "Ordenação múltipla" });
const getFirstPageSummary = () => screen.getByText("Exibindo 1–10 de 12 resultados");

vi.mock("../../services/audit/workflow/auditEditabilityService", () => ({
  clearStartAnalysisDecision: vi.fn().mockResolvedValue({}),
}));

vi.mock("../../services/audit/listing/auditSearchService", () => ({
  searchAudits: vi.fn(),
  searchSecondConsultationAudits: vi.fn(),
  searchBeneficiaries: vi.fn(),
  searchProviders: vi.fn(),
}));

vi.mock("../../services/audit/listing/secondConsultationBatchService", () => ({
  previewSecondConsultationBatch: vi.fn(),
  startSecondConsultationBatch: vi.fn(),
  getSecondConsultationBatch: vi.fn(),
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
  searchSecondConsultationAudits.mockReset();
  searchAudits.mockResolvedValue({ audits: [] });
  searchSecondConsultationAudits.mockResolvedValue({ audits: [] });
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

function SecondConsultationSheetReturn() {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <>
      <output data-testid="second-consultation-route-state">
        {JSON.stringify(location.state)}
      </output>
      <button
        type="button"
        onClick={() =>
          navigate("/auditorias/segunda-consulta", {
            replace: true,
            state: { refreshAuditSearch: true },
          })
        }
      >
        Voltar à lista
      </button>
    </>
  );
}

describe("AuditTable", () => {
  it("atualiza pesquisa salva anterior que não possui beneficiário por conta", async () => {
    globalThis.applicationState.set(
      "secondConsultationAuditSearchState:v1",
      JSON.stringify({
        audits: [
          {
            nrSeqAnalise: 1,
            currentGuides: [{ guideNumber: "A", accountNumbers: ["1"] }],
            accountCooperators: [{ accountNumber: "1", cooperatorName: "Dra. A" }],
          },
        ],
        filters: { date_from: "2026-11-01", date_to: "2026-11-30" },
        serverPaginated: false,
      }),
    );
    render(
      <MemoryRouter>
        <AuditTable secondConsultation />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(searchSecondConsultationAudits).toHaveBeenCalledWith(
        expect.objectContaining({
          date_from: "2026-11-01",
          date_to: "2026-11-30",
          page_size: null,
        }),
      ),
    );
  });

  it("carrega todas as análises da segunda consulta antes de agrupar por prestador", async () => {
    const audit = (number) => ({
      nrSeqAnalise: number,
      providerCode: "12",
      provider: "Prestador A",
      currentGuides: [
        { guideSequence: number, guideNumber: `G-${number}`, accountNumbers: [String(number)] },
      ],
      accountCooperators: [
        {
          accountNumber: String(number),
          cooperatorStatus: "identified",
          cooperatorKey: "C1",
          cooperatorName: "Dra. A",
        },
      ],
    });
    searchSecondConsultationAudits.mockResolvedValue({
      audits: [audit(1), audit(2)],
      selectedGuideCount: 2,
      unselectedGuideCount: 0,
      totalCount: 2,
      transactionId: 50,
      serverPaginated: false,
    });
    render(
      <MemoryRouter>
        <AuditTable secondConsultation />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));
    const provider = await screen.findByRole("button", { name: /Prestador A/ });
    expect(searchSecondConsultationAudits).toHaveBeenCalledWith(
      expect.objectContaining({ page_size: null }),
    );
    expect(screen.getAllByRole("button", { name: /Prestador A/ })).toHaveLength(1);
    fireEvent.click(provider);
    expect(screen.getByText("G-1")).toBeInTheDocument();
    expect(screen.getByText("G-2")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { name: "Cooperado: Dra. A" })).toHaveLength(1);
  });

  it.each([
    { selected: 2, unselected: 3, unidentified: 1, total: 5 },
    { selected: 0, unselected: 0, unidentified: 0, total: 0 },
  ])(
    "exibe os totalizadores de guias no final: $total",
    ({ selected, unselected, unidentified, total }) => {
      globalThis.applicationState.set(
        "secondConsultationAuditSearchState:v1",
        JSON.stringify({ guideCounts: { selected, unselected, unidentified } }),
      );

      render(
        <MemoryRouter>
          <AuditTable secondConsultation />
        </MemoryRouter>,
      );

      const resultMessage = screen.getByText("Nenhum resultado encontrado.");
      const summary = screen.getByRole("group", { name: "Resumo das guias" });
      expect(
        resultMessage.compareDocumentPosition(summary) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      const items = summary.querySelectorAll(".second-consultation-summary-item");
      expect(items[0]).toHaveTextContent(`Guias selecionadas para auditoria${selected}`);
      expect(items[1]).toHaveTextContent(`Guias não selecionadas para auditoria${unselected}`);
      expect(items[2]).toHaveTextContent(`Total${total}`);
      expect(items).toHaveLength(unidentified ? 4 : 3);
      if (unidentified) {
        expect(items[3]).toHaveTextContent(`Contas sem guia identificável${unidentified}`);
      }
    },
  );

  it("confirma a quantidade pendente antes de iniciar a ação de cada botão", async () => {
    globalThis.applicationState.set(
      "secondConsultationAuditSearchState:v1",
      JSON.stringify({
        searchId: "search-1",
        guideCounts: { selected: 1, unselected: 2, unidentified: 0 },
      }),
    );
    startSecondConsultationBatch.mockResolvedValue({
      batchId: null,
      status: "completed",
      totalAnalyses: 0,
      results: [],
    });
    previewSecondConsultationBatch.mockResolvedValue({
      pendingGuideCount: 2,
      pendingAnalysisCount: 1,
      excludedAnalysisCount: 0,
    });
    render(
      <MemoryRouter>
        <AuditTable secondConsultation />
      </MemoryRouter>,
    );

    const actions = [
      { name: "Liberar não selecionadas", scope: "unselected", decision: "liberar" },
      { name: "Glosar não selecionadas", scope: "unselected", decision: "glosar" },
      { name: "Liberar não auditadas", scope: "selected", decision: "liberar" },
      { name: "Glosar não auditadas", scope: "selected", decision: "glosar" },
    ];
    for (const [index, action] of actions.entries()) {
      await waitFor(() => expect(screen.getByRole("button", { name: action.name })).toBeEnabled());
      fireEvent.click(screen.getByRole("button", { name: action.name }));
      await waitFor(() => expect(previewSecondConsultationBatch).toHaveBeenCalledTimes(index + 1));
      expect(previewSecondConsultationBatch).toHaveBeenNthCalledWith(index + 1, {
        searchId: "search-1",
        scope: action.scope,
        decision: action.decision,
      });
      expect(screen.getByRole("dialog", { name: "Confirmar decisão em lote" })).toHaveTextContent(
        "2 guias pendentes em 1 análise",
      );
      const decisionLabel = action.decision === "glosar" ? "glosa" : "liberação";
      fireEvent.click(screen.getByRole("button", { name: `Confirmar ${decisionLabel} (2 guias)` }));
      await waitFor(() => expect(startSecondConsultationBatch).toHaveBeenCalledTimes(index + 1));
      expect(startSecondConsultationBatch).toHaveBeenNthCalledWith(index + 1, {
        searchId: "search-1",
        scope: action.scope,
        decision: action.decision,
        expectedPendingGuideCount: 2,
      });
    }
  });

  it("passa a conta da guia selecionada e retorna à mesma página de prestadores", async () => {
    const audits = Array.from({ length: 11 }, (_, index) => ({
      nrSeqAnalise: index + 1,
      providerCode: String(index + 1),
      provider: `Prestador ${index + 1}`,
      currentGuides: [
        {
          guideSequence: index + 1,
          guideNumber: `G-${index + 1}`,
          accountNumbers: [String(index + 1)],
        },
      ],
      accountCooperators: [
        {
          accountNumber: String(index + 1),
          cooperatorStatus: "identified",
          cooperatorKey: `C-${index + 1}`,
          cooperatorName: `Cooperado ${index + 1}`,
          beneficiaryName: `Beneficiário ${index + 1}`,
        },
      ],
    }));
    searchSecondConsultationAudits
      .mockResolvedValueOnce({ audits, transactionId: 50, totalCount: 11 })
      .mockResolvedValueOnce({ audits, transactionId: 51, totalCount: 11 });

    render(
      <MemoryRouter initialEntries={["/auditorias/segunda-consulta"]}>
        <Routes>
          <Route path="/auditorias/segunda-consulta" element={<AuditTable secondConsultation />} />
          <Route
            path="/auditorias/segunda-consulta/:auditNumber/ficha"
            element={<SecondConsultationSheetReturn />}
          />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));
    await screen.findByRole("button", { name: "1 - Prestador 1, 1 segunda consulta" });
    fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "11 - Prestador 11, 1 segunda consulta" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Auditar" }));

    expect(await screen.findByTestId("second-consultation-route-state")).toHaveTextContent(
      '"secondConsultationGuideAccountNumbers":["11"]',
    );
    expect(clearStartAnalysisDecision).not.toHaveBeenCalled();
    expect(
      JSON.parse(globalThis.applicationState.get("secondConsultationAuditSearchState:v1"))
        .currentPage,
    ).toBe(2);

    fireEvent.click(screen.getByRole("button", { name: "Voltar à lista" }));
    await waitFor(() => expect(searchSecondConsultationAudits).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole("button", { name: /Prestador 11/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Prestador 10/ })).not.toBeInTheDocument();
  });

  it("mostra falhas da pesquisa de Segunda Consulta sem exibir detalhes técnicos", async () => {
    searchSecondConsultationAudits.mockRejectedValueOnce(
      Object.assign(new Error("ORA-20011: detalhes internos"), { status: 422 }),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <MemoryRouter>
        <AuditTable secondConsultation />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Pesquisar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Os filtros não foram aceitos. Revise as datas e a quantidade de dias; os resultados da última pesquisa foram mantidos.",
    );
    expect(screen.queryByText(/ORA-20011/)).not.toBeInTheDocument();
  });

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
