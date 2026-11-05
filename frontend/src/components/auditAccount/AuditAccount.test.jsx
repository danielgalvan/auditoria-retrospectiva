import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { getAuditOccurrences } from "../../services/audit/observations/auditOccurrencesService";
import { getAuditObservations } from "../../services/audit/observations/auditObservationsService";
import { setResponsibleAccessDecision } from "../../utils/auditEditability";
import { InterfaceConfigurationContext } from "../../contexts/interfaceConfiguration";
import AuditAccount from "./AuditAccount";

const mocks = vi.hoisted(() => ({
  isReadOnly: false,
  editability: {},
  getAuditOccurrences: vi.fn(),
  getAuditObservations: vi.fn(),
  getAuditDiscountReasons: vi.fn(),
  getAuditTissGlosaReasons: vi.fn(),
  getAuditOccurrenceProtocols: vi.fn(),
  getAccountHonoraria: vi.fn(),
  useAuditAccountData: vi.fn(),
  addTissGlosaToBillingItem: vi.fn(),
  glossAuditBillingItem: vi.fn(),
  releaseAuditBillingItem: vi.fn(),
  processAuditBillingItemsBatch: vi.fn(),
  finalizeAuditAnalysis: vi.fn(),
  openAuditProtocolItemWindow: vi.fn(),
}));

vi.mock("../../hooks/useAuditEditability", () => ({
  useAuditEditability: () => ({
    ...mocks.editability,
    isReadOnly: mocks.isReadOnly || mocks.editability.isReadOnly,
  }),
}));
vi.mock("../../services/audit/workflow/auditEditabilityService", async (importOriginal) => ({
  ...(await importOriginal()),
  finalizeAuditAnalysis: mocks.finalizeAuditAnalysis,
}));
vi.mock("../../services/audit/observations/auditOccurrencesService", () => ({
  getAuditOccurrences: mocks.getAuditOccurrences,
  glossAuditOccurrence: vi.fn(),
  releaseAuditOccurrence: vi.fn(),
}));
vi.mock("../../services/audit/observations/auditObservationsService", () => ({
  createAuditObservation: vi.fn(),
  deleteAuditObservation: vi.fn(),
  getAuditObservations: mocks.getAuditObservations,
  updateAuditObservation: vi.fn(),
}));
vi.mock("../../services/audit/discounts/auditDiscountReasonsService", () => ({
  getAuditDiscountReasons: mocks.getAuditDiscountReasons,
}));
vi.mock("../../services/audit/discounts/auditTissGlosaReasonsService", () => ({
  getAuditTissGlosaReasons: mocks.getAuditTissGlosaReasons,
}));
vi.mock("../../services/audit/occurrenceProtocolsService", () => ({
  getAuditOccurrenceProtocols: mocks.getAuditOccurrenceProtocols,
  getOccurrenceProtocolAttachmentContent: vi.fn(),
}));
vi.mock("./occurrences/auditProtocolItemWindow", () => ({
  openAuditProtocolItemWindow: mocks.openAuditProtocolItemWindow,
}));
vi.mock("../../services/audit/account/accountHonorariaService", () => ({
  getAccountHonoraria: mocks.getAccountHonoraria,
}));
vi.mock("../../services/audit/items/billingItemsService", async (importOriginal) => ({
  ...(await importOriginal()),
  addTissGlosaToBillingItem: mocks.addTissGlosaToBillingItem,
  glossAuditBillingItem: mocks.glossAuditBillingItem,
  releaseAuditBillingItem: mocks.releaseAuditBillingItem,
  processAuditBillingItemsBatch: mocks.processAuditBillingItemsBatch,
}));
vi.mock("./data/useAuditAccountData", () => ({ useAuditAccountData: mocks.useAuditAccountData }));
vi.mock("./checklist/useAuditItemChecklist", () => ({
  getBillingItemCheckReference: (value) =>
    value?.procedureAccountId
      ? { itemType: "P", sourceId: String(value.procedureAccountId) }
      : value?.materialAccountId
        ? { itemType: "M", sourceId: String(value.materialAccountId) }
        : null,
  useAuditItemChecklist: () => ({
    checkedByKey: new Map(),
    error: "",
    hasTransaction: true,
    isLoading: false,
    isUpdating: false,
    setAll: vi.fn(),
    toggleItem: vi.fn(),
  }),
}));
vi.mock("./data/AccountData", () => ({ default: () => null }));
vi.mock("./procedures/AccountProcedures", async () => {
  const { getBillingItemSelectionKey } = await import("./selection/billingItemSelectionContext");
  const { useBillingItemSelection } = await import("./selection/useBillingItemSelection");

  function MockAccountProcedures({ items, isReadOnly }) {
    const { isSelected, toggleItem } = useBillingItemSelection();
    return (
      <section>
        <h2>Procedimentos carregados</h2>
        <output data-testid="procedures-props">{JSON.stringify({ items, isReadOnly })}</output>
        {items.map((billingItem) => {
          const key = getBillingItemSelectionKey(billingItem, billingItem.accountNumber);
          return (
            <label key={billingItem.id}>
              <input
                type="checkbox"
                aria-label={`Selecionar item ${billingItem.number} em Procedimentos`}
                checked={isSelected(key)}
                onChange={() => toggleItem(billingItem, billingItem.accountNumber)}
              />
              {billingItem.number}
            </label>
          );
        })}
      </section>
    );
  }

  return { default: MockAccountProcedures };
});

const item = {
  id: "item-1",
  accountNumber: 13470,
  number: "10101012",
  date: "04/09/2026",
  startTime: "08:25",
  tableDescription: "TUSS",
  type: "Consulta",
  expenseType: "1",
  procedureAccountId: "62442",
  procedureType: "P",
  currentValue: 20,
  auditedValue: 0,
  finalValue: 20,
  unitValue: 10,
  billedQuantity: 2,
  finalQuantity: 2,
  guideNumber: 777,
};

const accountData = {
  accountNumber: 13470,
  audit: {
    beneficiaryType: "interchange",
    provider: "Prestador de teste",
    beneficiary: "Beneficiário de teste",
    releasedValue: "R$ 20,00",
  },
  billingGeneralItems: [item],
  billingHeader: { admissionType: "", billingType: "" },
  billingItems: [
    {
      number: 13470,
      guideNumber: 777,
      type: "Guia de consulta",
      guideStatus: "Pendente de análise",
    },
  ],
  billingTransactionId: 9001,
  isRefreshing: false,
  loadError: "",
  refreshAudit: vi.fn(),
};

function renderPage() {
  return render(
    <InterfaceConfigurationContext.Provider
      value={{
        showAuditValues: true,
        discountQuantityInput: "discounted",
        defaultReleaseMotiveId: "38",
        defaultGlosaMotiveId: "",
        showProfileSwitcher: true,
        loading: false,
      }}
    >
      <MemoryRouter initialEntries={["/audits/9741/audit"]}>
        <Routes>
          <Route path="/" element={<div data-testid="home-route" />} />
          <Route path="/audits/:auditNumber/audit" element={<AuditAccount />} />
          <Route path="/audits/:auditNumber" element={<div data-testid="audit-list-route" />} />
        </Routes>
      </MemoryRouter>
    </InterfaceConfigurationContext.Provider>,
  );
}

async function expandGuide() {
  return screen.findByText("Consulta");
}

async function selectTissReason() {
  fireEvent.click(await screen.findByRole("button", { name: "Abrir lista de motivos TISS" }));
  const listbox = await screen.findByRole("listbox", { name: "Motivos TISS disponíveis" });
  fireEvent.click(within(listbox).getByRole("option", { name: /1005/ }));
}

beforeEach(() => {
  mocks.isReadOnly = false;
  mocks.editability = {};
  mocks.useAuditAccountData.mockReturnValue(accountData);
  mocks.getAuditOccurrences.mockResolvedValue({ occurrences: [] });
  mocks.addTissGlosaToBillingItem.mockResolvedValue({});
  mocks.glossAuditBillingItem.mockResolvedValue({});
  mocks.releaseAuditBillingItem.mockResolvedValue({});
  mocks.processAuditBillingItemsBatch.mockImplementation((_audit, _transactionId, batch) =>
    Promise.resolve({
      accepted: true,
      operationId: `operation-${batch.operation}`,
      auditNumber: 9741,
      operation: batch.operation,
      purpose: batch.purpose || "selected_items",
      status: "queued",
      total: batch.items.length,
    }),
  );
  mocks.finalizeAuditAnalysis.mockResolvedValue({
    audit: { status: "Auditoria técnica finalizada" },
    processCompleted: false,
  });
  mocks.getAuditOccurrenceProtocols.mockResolvedValue([]);
  mocks.getAccountHonoraria.mockResolvedValue({ items: [] });
  mocks.getAuditObservations.mockResolvedValue({ audit: [], account: [] });
  mocks.getAuditDiscountReasons.mockResolvedValue([
    {
      id: "M02",
      description: "Motivo teste",
      opinion: "Justificativa padrão",
      requiresOpinion: true,
    },
  ]);
  mocks.getAuditTissGlosaReasons.mockResolvedValue([
    { sequence: 105, code: "1005", description: "Atendimento anterior à inclusão" },
  ]);
});

afterEach(() => {
  cleanup();
  globalThis.applicationState.clear();
  vi.clearAllMocks();
});

describe("AuditAccount", () => {
  it("retorna para a auditoria ao acionar Voltar", async () => {
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: /Voltar/ }));

    expect(await screen.findByTestId("audit-list-route")).toBeInTheDocument();
  });

  it.each([true, false])(
    "navega para o início somente quando a finalização encerra o processo (%s)",
    async (completed) => {
      mocks.editability = {
        isReadOnly: false,
        isResolved: true,
        isResponsible: true,
        requiresStartConfirmation: false,
        requiresResponsibleChoice: false,
        status: "Em análise médica",
        statusCode: "A",
        responsibleUsername: "t3590",
      };
      mocks.finalizeAuditAnalysis.mockResolvedValue({
        audit: { status: "Auditoria técnica finalizada" },
        processCompleted: completed,
      });
      globalThis.applicationState.set("username", "t3590");
      renderPage();

      fireEvent.click(await screen.findByRole("button", { name: "Finalizar análise" }));
      fireEvent.click(screen.getByRole("button", { name: "Finalizar" }));

      if (completed) {
        expect(await screen.findByTestId("home-route")).toBeInTheDocument();
      } else {
        expect(screen.queryByTestId("home-route")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Finalizar análise" })).toBeInTheDocument();
      }
      expect(mocks.finalizeAuditAnalysis).toHaveBeenCalledWith("9741");
    },
  );

  it("integra a navegação de abas e passa os itens filtrados para a aba selecionada", async () => {
    renderPage();

    expect(await screen.findByRole("button", { name: "Relatório de Intercâmbio" })).toBeEnabled();

    expect(
      await screen.findByRole("button", { name: /Conta 13470.*Guias: 777/ }, { timeout: 10000 }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Procedimentos" }));

    expect(await screen.findByRole("heading", { name: "Procedimentos carregados" })).toBeVisible();
    expect(JSON.parse(screen.getByTestId("procedures-props").textContent)).toMatchObject({
      items: [expect.objectContaining({ id: "item-1", procedureAccountId: "62442" })],
      isReadOnly: false,
    });

    fireEvent.click(screen.getByRole("button", { name: "Conta geral" }));
    await expandGuide();
    fireEvent.click(screen.getByRole("button", { name: "Expandir detalhes" }));

    expect(screen.getByRole("complementary", { name: "Pendências" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Pendências/ })).toBeInTheDocument();
    expect(screen.queryByText("Selecione um item para consultar as ocorrências.")).toBeNull();

    fireEvent.click(screen.getByText("Consulta").closest("tr"));
    expect(getAuditOccurrences).not.toHaveBeenCalled();
  }, 15_000);

  it("mantém a conta em modo de consulta após a escolha feita na tela anterior", async () => {
    setResponsibleAccessDecision("9741", "view");
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Procedimentos" }));

    expect(JSON.parse((await screen.findByTestId("procedures-props")).textContent)).toMatchObject({
      isReadOnly: true,
    });
    expect(screen.queryByRole("dialog", { name: "Acessar análise" })).not.toBeInTheDocument();
  });

  it("leva a seleção do item até a confirmação da glosa e atualiza seus valores", async () => {
    renderPage();
    await expandGuide();

    fireEvent.click(screen.getByRole("button", { name: "Glosar Item" }));
    await screen.findByRole("option", { name: "Motivo teste" });
    await selectTissReason();
    fireEvent.change(screen.getByLabelText(/Motivo da glosa/), {
      target: { value: "M02" },
    });
    fireEvent.change(screen.getByLabelText("Quantidade glosada"), {
      target: { value: "1" },
    });
    fireEvent.change(screen.getByLabelText(/Justificativa/), {
      target: { value: "Quantidade não justificada" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar glosa" }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Glosar Item" })).not.toBeInTheDocument(),
    );
    const row = screen.getByRole("row", { name: /Consulta/ });
    const cells = within(row).getAllByRole("cell");
    const headers = within(row.closest("table")).getAllByRole("columnheader");
    const expectCell = (columnName, value) => {
      const columnIndex = headers.findIndex((header) => header.textContent.trim() === columnName);
      expect(cells[columnIndex]).toHaveTextContent(value);
    };

    expectCell("Qtd. glosas", "1");
    expectCell("Valor glosa total", "10");
    expectCell("Qtd. autorizada", "1");
    expectCell("Valor final", /10,00/);
  });

  it("fecha a glosa individual sem aplicar alteração ao cancelar", async () => {
    renderPage();
    await expandGuide();

    fireEvent.click(screen.getByRole("button", { name: "Glosar Item" }));
    expect(await screen.findByRole("dialog", { name: "Glosar Item" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog", { name: "Glosar Item" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Glosar Item" })).toBeInTheDocument();
  });

  it("fecha a dialog depois de salvar a glosa de um participante", async () => {
    mocks.getAccountHonoraria.mockResolvedValue({
      items: [
        {
          id: "honorarium-1",
          accountNumber: "13470",
          procedureAccountId: "procedure-1",
          guideNumber: "777",
          procedureCode: "30306027",
          procedureDescription: "Facectomia",
          billedQuantity: 1,
          currentValue: 100,
          finalQuantity: 1,
          participants: [
            {
              id: "participant-1",
              status: "L",
              hasActiveGlosa: false,
              name: "Dra. Marina Costa",
              participationDegree: "Anestesista",
            },
          ],
        },
      ],
    });
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Honorários" }));
    const participants = await screen.findByRole("region", {
      name: "Participantes do procedimento 30306027",
    });
    fireEvent.click(within(participants).getByRole("button", { name: "Glosar Item" }));
    const dialog = await screen.findByRole("dialog", { name: "Glosar Item" });
    await screen.findByRole("option", { name: "Motivo teste" });
    fireEvent.change(within(dialog).getByRole("combobox", { name: "Motivo da glosa" }), {
      target: { value: "M02" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar glosa" }));

    await waitFor(() => {
      expect(mocks.glossAuditBillingItem).toHaveBeenCalledWith(
        "9741",
        9001,
        expect.objectContaining({
          isHonorariaParticipant: true,
          procedureParticipantId: "participant-1",
        }),
        expect.objectContaining({ motiveType: "N", discountedQuantity: 1 }),
      );
      expect(screen.queryByRole("dialog", { name: "Glosar Item" })).not.toBeInTheDocument();
    });
  });

  it("mantém aberta a dialog do participante quando a gravação falha", async () => {
    mocks.getAccountHonoraria.mockResolvedValue({
      items: [
        {
          id: "honorarium-1",
          accountNumber: "13470",
          procedureAccountId: "procedure-1",
          guideNumber: "777",
          procedureCode: "30306027",
          procedureDescription: "Facectomia",
          billedQuantity: 1,
          currentValue: 100,
          finalQuantity: 1,
          participants: [
            {
              id: "participant-1",
              status: "L",
              hasActiveGlosa: false,
              name: "Dra. Marina Costa",
              participationDegree: "Anestesista",
            },
          ],
        },
      ],
    });
    mocks.glossAuditBillingItem.mockRejectedValueOnce(new Error("Falha ao glosar participante"));
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Honorários" }));
    const participants = await screen.findByRole("region", {
      name: "Participantes do procedimento 30306027",
    });
    fireEvent.click(within(participants).getByRole("button", { name: "Glosar Item" }));
    const dialog = await screen.findByRole("dialog", { name: "Glosar Item" });
    await screen.findByRole("option", { name: "Motivo teste" });
    fireEvent.change(within(dialog).getByRole("combobox", { name: "Motivo da glosa" }), {
      target: { value: "M02" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar glosa" }));

    expect(await within(dialog).findByText("Falha ao glosar participante")).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Glosar Item" })).toBeInTheDocument();
  });

  it("envia os itens selecionados em lote e fecha a janela após a aceitação", async () => {
    const secondItem = {
      ...item,
      id: "item-2",
      number: "10101020",
      type: "Consulta de retorno",
      procedureAccountId: "62443",
      currentValue: 15,
      auditedValue: 0,
      finalValue: 15,
      unitValue: 5,
      billedQuantity: 3,
      finalQuantity: 3,
    };
    mocks.useAuditAccountData.mockReturnValue({
      ...accountData,
      billingGeneralItems: [item, secondItem],
    });
    renderPage();
    await expandGuide();

    fireEvent.click(screen.getByRole("checkbox", { name: /Selecionar item 10101012/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Selecionar item 10101020/ }));
    fireEvent.click(screen.getByRole("button", { name: "Glosar selecionados (2)" }));
    await screen.findByRole("option", { name: "Motivo teste" });
    await selectTissReason();
    fireEvent.change(screen.getByRole("combobox", { name: "Motivo da glosa" }), {
      target: { value: "M02" },
    });
    fireEvent.change(screen.getByLabelText(/Justificativa/), {
      target: { value: "Justificativa comum para o lote" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar Glosa dos Itens" }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Glosa dos itens selecionados" })).toBeNull(),
    );
    expect(mocks.processAuditBillingItemsBatch).toHaveBeenCalledOnce();
    const [, , batch] = mocks.processAuditBillingItemsBatch.mock.calls[0];
    expect(batch).toMatchObject({
      operation: "gloss",
      purpose: "selected_items",
      tissMotiveId: 105,
      notes: "Justificativa comum para o lote",
    });
    expect(batch.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ clientId: "item-1", discountedQuantity: 2 }),
        expect.objectContaining({ clientId: "item-2", discountedQuantity: 3 }),
      ]),
    );
    expect(screen.queryByRole("button", { name: /Glosar selecionados/ })).not.toBeInTheDocument();
  }, 15_000);

  it("mantém os itens selecionados ao trocar entre abas", async () => {
    const secondItem = {
      ...item,
      id: "item-2",
      number: "10101020",
      type: "Consulta de retorno",
      procedureAccountId: "62443",
      currentValue: 15,
      auditedValue: 0,
      finalValue: 15,
      unitValue: 5,
      billedQuantity: 3,
      finalQuantity: 3,
    };
    mocks.useAuditAccountData.mockReturnValue({
      ...accountData,
      billingGeneralItems: [item, secondItem],
    });
    renderPage();
    await expandGuide();

    fireEvent.click(screen.getByRole("checkbox", { name: /Selecionar item 10101012/ }));
    fireEvent.click(screen.getByRole("button", { name: "Procedimentos" }));
    expect(await screen.findByRole("heading", { name: "Procedimentos carregados" })).toBeVisible();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Selecionar item 10101020 em Procedimentos" }),
    );

    expect(screen.getByRole("button", { name: "Glosar selecionados (2)" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Conta geral" }));
    await expandGuide();
    expect(screen.getByRole("checkbox", { name: /Selecionar item 10101012/ })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /Selecionar item 10101020/ })).toBeChecked();
  });

  it("envia a glosa total em segundo plano e aguarda o resultado para atualizar o resumo", async () => {
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Glosa Total" }));
    await selectTissReason();
    fireEvent.change(await screen.findByRole("combobox", { name: "Motivo da glosa" }), {
      target: { value: "M02" },
    });
    fireEvent.change(screen.getByLabelText(/Justificativa/), {
      target: { value: "Conta sem documentação suficiente" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar Glosa Total" }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Glosa Total" })).not.toBeInTheDocument(),
    );
    expect(mocks.processAuditBillingItemsBatch).toHaveBeenCalledOnce();
    const [, , batch] = mocks.processAuditBillingItemsBatch.mock.calls[0];
    expect(batch).toMatchObject({
      operation: "gloss",
      purpose: "total_gloss",
      tissMotiveId: 105,
      notes: "Conta sem documentação suficiente",
    });
    expect(batch.items).toHaveLength(1);
    expect(screen.queryByRole("region", { name: "Dados da glosa total" })).toBeNull();
    expect(screen.getByRole("button", { name: "Glosa Total" })).toBeInTheDocument();
  });

  it("bloqueia glosas quando a auditoria está somente para consulta", async () => {
    mocks.isReadOnly = true;
    renderPage();

    expect(await screen.findByRole("button", { name: "Glosa Total" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Atualizar" })).toBeDisabled();
    await expandGuide();
    expect(screen.getByRole("button", { name: "Glosar Item" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Expandir detalhes" }));
    expect(screen.getByRole("complementary", { name: "Pendências" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Glosar Item" }));
    expect(screen.queryByRole("dialog", { name: "Glosar Item" })).not.toBeInTheDocument();
  });

  it("atualiza os Protocolos ao clicar em Atualizar", async () => {
    renderPage();
    await waitFor(() => expect(mocks.getAuditOccurrenceProtocols).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "Atualizar" }));

    await waitFor(() => expect(mocks.getAuditOccurrenceProtocols).toHaveBeenCalledTimes(2));
  });

  it("abre em nova janela o protocolo correspondente ao item do alerta azul", async () => {
    const protocols = [
      {
        sequence: 119,
        code: "PROTO-1",
        rules: [
          {
            filters: [
              {
                items: [{ type: "P", procedureCode: "10101012", procedureDescription: "Consulta" }],
              },
            ],
          },
        ],
      },
    ];
    mocks.getAuditOccurrenceProtocols.mockResolvedValue(protocols);
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Protocolo do item Consulta" }));

    expect(mocks.openAuditProtocolItemWindow).toHaveBeenCalledWith(
      "9741",
      expect.objectContaining({
        number: "10101012",
        accountNumber: 13470,
        procedureAccountId: "62442",
      }),
      protocols,
    );
  });

  it("abre as observações da auditoria com os identificadores da conta atual", async () => {
    mocks.getAuditObservations.mockResolvedValue({
      audit: [
        {
          sequence: 17,
          userDisplayName: "Auditor",
          registeredAt: "2026-09-23T10:00:00",
          observation: "Observação da conta em auditoria",
          observationGrid: "Observação da conta em auditoria",
        },
      ],
      account: [],
    });
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Observações" }));

    expect(
      await screen.findByRole("dialog", {
        name: "Observações — Auditoria nº 9741",
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Observação da conta em auditoria")).toBeInTheDocument();
    expect(getAuditObservations).toHaveBeenCalledWith("9741");
  });
});
