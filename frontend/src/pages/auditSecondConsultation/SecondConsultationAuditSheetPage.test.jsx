import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import SecondConsultationAuditSheetPage from "./SecondConsultationAuditSheetPage";

const mocks = vi.hoisted(() => ({
  getAuditAccountHistory: vi.fn(),
  getAuditAccountOpinions: vi.fn(),
  searchSecondConsultationAudits: vi.fn(),
}));

vi.mock("../../services/audit/observations/auditItemOpinionsService", () => ({
  getAuditAccountHistory: mocks.getAuditAccountHistory,
  getAuditAccountOpinions: mocks.getAuditAccountOpinions,
}));

vi.mock("../../services/audit/listing/auditSearchService", () => ({
  searchSecondConsultationAudits: mocks.searchSecondConsultationAudits,
}));

function createAudit(overrides = {}) {
  return {
    nrSeqAnalise: 9885,
    status: "Em auditoria",
    provider: "Clínica Central",
    providerCode: "12345",
    beneficiary: "Beneficiário da análise",
    currentGuides: [
      { guideNumber: "GUIA-1", accountNumbers: ["101", "102"] },
      { guideNumber: "GUIA-2", accountNumbers: ["103", "104"] },
    ],
    guideAuthorizations: [
      {
        accountNumber: "101",
        guideNumber: "GUIA-1",
        authorization: "SENHA-101",
        requestNumber: "REQ-101",
      },
      {
        accountNumber: "102",
        guideNumber: "GUIA-1",
        authorization: "SENHA-102",
        requestNumber: "REQ-102",
      },
      {
        accountNumber: "102",
        guideNumber: "GUIA-1",
        authorization: "SENHA-102-B",
        requestNumber: "REQ-102-B",
      },
    ],
    accountCooperators: [
      {
        accountNumber: "101",
        beneficiaryName: "Beneficiário 101",
        cooperatorStatus: "identified",
        cooperatorName: "Dra. Ana",
      },
      {
        accountNumber: "102",
        beneficiaryName: "Beneficiário 102",
        cooperatorStatus: "identified",
        cooperatorName: "Dra. Ana",
      },
      { accountNumber: "103", cooperatorStatus: "ambiguous" },
    ],
    accountAttendanceDates: {
      101: "25/11/2026",
      102: "25/11/2026",
      103: "24/11/2026",
    },
    previousAttendances: [
      {
        currentAccountNumber: "101",
        currentAttendanceDate: "25/11/2026",
        accountNumber: "88",
        guideNumber: "GUIA-ANTERIOR",
        attendanceDate: "20/11/2026",
        intervalDays: 5,
        analysisNumber: 4500,
      },
      {
        currentAccountNumber: "999",
        accountNumber: "77",
        guideNumber: "OUTRA-GUIA",
        attendanceDate: "19/11/2026",
        intervalDays: 6,
      },
    ],
    ...overrides,
  };
}

function renderSheet({ audit, routeAuditNumber = "9885", search = "", accountNumbers } = {}) {
  const state = audit
    ? {
        audit,
        returnPath: "/auditorias/segunda-consulta",
        secondConsultationGuideAccountNumbers: accountNumbers,
      }
    : undefined;

  return render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: `/auditorias/segunda-consulta/${routeAuditNumber}/ficha`,
          search,
          state,
        },
      ]}
    >
      <Routes>
        <Route
          path="/auditorias/segunda-consulta/:auditNumber/ficha"
          element={<SecondConsultationAuditSheetPage />}
        />
        <Route path="/auditorias/segunda-consulta" element={<p>Lista de segunda consulta</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mocks.getAuditAccountHistory.mockResolvedValue({ history: [] });
  mocks.getAuditAccountOpinions.mockResolvedValue({ opinions: [] });
  mocks.searchSecondConsultationAudits.mockResolvedValue({ audits: [] });
  vi.spyOn(window, "alert").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe("SecondConsultationAuditSheetPage", () => {
  it("exibe a ficha, consulta eventos e justificativas, e mantém as ações informativas", async () => {
    const audit = createAudit();
    mocks.getAuditAccountHistory.mockImplementation((_, accountNumber) =>
      Promise.resolve(
        accountNumber === "101"
          ? {
              history: [
                {
                  sequence: "H-1",
                  event: "Item liberado",
                  createdAt: "2026-11-25T10:30:00",
                  itemType: "Procedimento",
                  group: "Auditoria Médica",
                  username: "t3590",
                  observation: "Justificativa do evento",
                },
              ],
            }
          : { history: [] },
      ),
    );
    mocks.getAuditAccountOpinions.mockImplementation((_, accountNumber) =>
      Promise.resolve(
        accountNumber === "101"
          ? {
              opinions: [
                {
                  createdAt: "2026-11-25T11:00:00",
                  group: "Auditoria Médica",
                  auditor: "Daniel",
                  opinion: "Parecer registrado",
                },
              ],
            }
          : { opinions: [] },
      ),
    );

    renderSheet({ audit, accountNumbers: ["101", "102", "103", "104"] });

    expect(
      await screen.findByRole("heading", { name: "Ficha de auditoria — Segunda Consulta" }),
    ).toBeVisible();
    expect(screen.getByText("Clínica Central")).toBeVisible();
    expect(screen.getByText("Dra. Ana, Vínculo ambíguo, Não identificado")).toBeVisible();
    expect(screen.getByText("SENHA-101")).toBeVisible();
    expect(screen.getByText("REQ-102-B")).toBeVisible();
    expect(screen.getAllByText("GUIA-2")).not.toHaveLength(0);
    expect(screen.getByText("GUIA-ANTERIOR")).toBeVisible();
    expect(screen.queryByText("OUTRA-GUIA")).not.toBeInTheDocument();
    expect(await screen.findByText(/Conta 101 · Item liberado/)).toBeVisible();
    expect(screen.getByText("Justificativa do evento")).toBeVisible();
    expect(screen.getByText("Parecer registrado")).toBeVisible();

    const guideRows = screen.getAllByRole("row");
    expect(guideRows).toHaveLength(8);
    const actions = screen.getAllByRole("button", { name: "Reconsiderar" });
    expect(actions).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Revisar" })).toHaveLength(2);

    fireEvent.click(actions[0]);
    expect(window.alert).toHaveBeenCalledWith(
      'A ação "Reconsiderar" para a guia GUIA-1 será implementada na fase 2. Nenhuma decisão foi registrada.',
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Revisar" })[1]);
    expect(window.alert).toHaveBeenLastCalledWith(
      'A ação "Revisar" para a guia GUIA-2 será implementada na fase 2. Nenhuma decisão foi registrada.',
    );
    expect(mocks.getAuditAccountHistory).toHaveBeenCalledTimes(4);
    expect(mocks.getAuditAccountOpinions).toHaveBeenCalledTimes(4);

    fireEvent.click(screen.getByRole("button", { name: "← Voltar" }));
    expect(await screen.findByText("Lista de segunda consulta")).toBeVisible();
  });

  it("mostra estados vazios quando não há consultas anteriores, eventos ou justificativas", async () => {
    const audit = createAudit({ previousAttendances: [] });

    renderSheet({ audit, accountNumbers: ["101"] });

    expect(
      await screen.findByText("Nenhum atendimento anterior correspondente foi encontrado."),
    ).toBeVisible();
    expect(screen.getByText("Nenhum evento registrado para as contas desta guia.")).toBeVisible();
    expect(
      screen.getByText("Nenhum parecer ou justificativa registrado para as contas desta guia."),
    ).toBeVisible();
  });

  it("recupera a análise pela busca de Segunda Consulta quando abre sem estado de navegação", async () => {
    mocks.searchSecondConsultationAudits.mockResolvedValue({
      audits: [createAudit({ nrSeqAnalise: 1234 }), createAudit()],
    });

    renderSheet({
      search: "?date_from=2026-11-01&date_to=2026-11-30&provider_code=12345&accounts=101",
    });

    expect(
      await screen.findByRole("heading", { name: "Ficha de auditoria — Segunda Consulta" }),
    ).toBeVisible();
    expect(mocks.searchSecondConsultationAudits).toHaveBeenCalledWith({
      date_from: "2026-11-01",
      date_to: "2026-11-30",
      provider_code: "12345",
      page_number: 1,
      page_size: null,
      page_only: false,
      sort_criteria: [],
    });
    expect(mocks.getAuditAccountHistory).toHaveBeenCalledWith("9885", "101");
    expect(screen.getAllByText("GUIA-1")).not.toHaveLength(0);
  });

  it("informa quando a busca não recupera a análise e permite voltar à lista", async () => {
    mocks.searchSecondConsultationAudits.mockRejectedValue(new Error("Falha na busca"));

    renderSheet({ search: "?date_from=2026-11-01&date_to=2026-11-30" });

    expect(
      await screen.findByText(
        "Não foi possível recuperar esta análise na pesquisa de Segunda Consulta. Volte à lista e abra a guia novamente.",
      ),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "← Voltar" }));
    expect(await screen.findByText("Lista de segunda consulta")).toBeVisible();
  });

  it("exibe falhas separadas ao carregar eventos e justificativas", async () => {
    mocks.getAuditAccountHistory.mockRejectedValue(new Error("Falha de histórico"));
    mocks.getAuditAccountOpinions.mockRejectedValue(new Error("Falha de pareceres"));

    renderSheet({ audit: createAudit(), accountNumbers: ["101"] });

    expect(
      await screen.findByText("Eventos: não foi possível carregar a conta 101."),
    ).toHaveAttribute("role", "alert");
    expect(
      screen.getByText("Justificativas: não foi possível carregar a conta 101."),
    ).toHaveAttribute("role", "alert");
  });

  it("mostra uma orientação se os dados da ficha não estiverem na rota", () => {
    renderSheet({});

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(
      "Os dados desta ficha não estão disponíveis. Volte à lista de Segunda Consulta e abra a guia novamente.",
    );
    expect(within(alert).queryByText("Recarregando os dados da ficha...")).not.toBeInTheDocument();
  });
});
