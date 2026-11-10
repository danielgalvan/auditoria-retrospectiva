import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuditAccountTabContent from "./AuditAccountTabContent";

const mocks = vi.hoisted(() => ({ renderTab: vi.fn() }));
vi.mock("./general/AccountGeneral", () => ({
  default: (props) => {
    mocks.renderTab("Conta geral", props);
    return <output data-testid="tab">Conta geral</output>;
  },
}));
vi.mock("./guides/AccountGuides", () => ({
  default: (props) => {
    mocks.renderTab("Guias", props);
    return <output data-testid="tab">Guias</output>;
  },
}));
vi.mock("./procedures/AccountProcedures", () => ({
  default: (props) => {
    mocks.renderTab("Procedimentos", props);
    return <output data-testid="tab">Procedimentos</output>;
  },
}));
vi.mock("./packages/AccountPackages", () => ({
  default: (props) => {
    mocks.renderTab("Pacotes", props);
    return <output data-testid="tab">Pacotes</output>;
  },
}));
vi.mock("./dailies/AccountDailies", () => ({
  default: (props) => {
    mocks.renderTab("Diárias", props);
    return <output data-testid="tab">Diárias</output>;
  },
}));
vi.mock("./fees/AccountFees", () => ({
  default: (props) => {
    mocks.renderTab("Taxas", props);
    return <output data-testid="tab">Taxas</output>;
  },
}));
vi.mock("./materials/AccountMaterials", () => ({
  default: (props) => {
    mocks.renderTab("Materiais", props);
    return <output data-testid="tab">Materiais</output>;
  },
}));
vi.mock("./medications/AccountMedications", () => ({
  default: (props) => {
    mocks.renderTab("Medicamentos", props);
    return <output data-testid="tab">Medicamentos</output>;
  },
}));
vi.mock("./opme/AccountOpme", () => ({
  default: (props) => {
    mocks.renderTab("OPME", props);
    return <output data-testid="tab">OPME</output>;
  },
}));
vi.mock("./gases/AccountGases", () => ({
  default: (props) => {
    mocks.renderTab("Gases", props);
    return <output data-testid="tab">Gases</output>;
  },
}));
vi.mock("./hemotherapy/AccountHemotherapy", () => ({
  default: (props) => {
    mocks.renderTab("Proc. hemoterápicos", props);
    return <output data-testid="tab">Proc. hemoterápicos</output>;
  },
}));
vi.mock("./fees/AccountHonoraria", () => ({
  default: (props) => {
    mocks.renderTab("Honorários", props);
    return <output data-testid="tab">Honorários</output>;
  },
}));
vi.mock("./discountedItems/AccountDiscountedItems", () => ({
  default: (props) => {
    mocks.renderTab("Itens glosados", props);
    return <output data-testid="tab">Itens glosados</output>;
  },
}));
vi.mock("./advanceAudit/AccountAdvanceAudit", () => ({
  default: (props) => {
    mocks.renderTab("Aud. antecipada", props);
    return <output data-testid="tab">Aud. antecipada</output>;
  },
}));

const definitions = [
  ["Procedimentos", "1", { procedureAccountId: "proc", procedureType: "P" }],
  ["Pacotes", "4", { procedureAccountId: "package" }],
  ["Diárias", "3", {}],
  ["Taxas", "2", {}],
  ["Materiais", "3", { materialAccountId: "mat" }],
  ["Medicamentos", "2", { materialAccountId: "med" }],
  ["OPME", "7", { materialAccountId: "opme" }],
  ["Gases", "1", { materialAccountId: "gas" }],
  ["Proc. hemoterápicos", "1", { procedureAccountId: "hemo", procedureType: "HM" }],
];
const emptyTabDefinitions = [
  [
    "Conta geral",
    { billingItems: [], billingGeneralItems: [] },
    "Nenhum item faturado encontrado para esta análise.",
  ],
  ["Guias", { billingItems: [] }, "Nenhuma guia encontrada para esta análise."],
  [
    "Procedimentos",
    { billingGeneralItems: [] },
    "Nenhum procedimento encontrado para esta análise.",
  ],
  ["Pacotes", { billingGeneralItems: [] }, "Nenhum pacote encontrado para esta análise."],
  ["Diárias", { billingGeneralItems: [] }, "Nenhuma diária encontrada para esta análise."],
  ["Taxas", { billingGeneralItems: [] }, "Nenhuma taxa encontrada para esta análise."],
  ["Materiais", { billingGeneralItems: [] }, "Nenhum material encontrado para esta análise."],
  ["Medicamentos", { billingGeneralItems: [] }, "Nenhum medicamento encontrado para esta análise."],
  ["OPME", { billingGeneralItems: [] }, "Nenhum item de OPME encontrado para esta análise."],
  ["Gases", { billingGeneralItems: [] }, "Nenhum gás encontrado para esta análise."],
  [
    "Proc. hemoterápicos",
    { billingGeneralItems: [] },
    "Nenhum procedimento hemoterápico encontrado para esta análise.",
  ],
  ["Itens glosados", { itemDiscounts: {} }, "Nenhum item glosado encontrado para esta análise."],
];
const generalItems = definitions.map(([id, expenseType, identifiers], index) => ({
  id,
  expenseType,
  ...identifiers,
  accountNumber: index % 2 ? 20 : 10,
  guideNumber: 295,
  billedQuantity: 2,
  currentValue: 100,
  unitValue: 50,
  auditedValue: 0,
}));
const props = {
  auditNumber: 9885,
  accountNumber: 10,
  audit: { provider: "Hospital" },
  billingGeneralItems: generalItems,
  billingHeader: { admissionType: "Clínica", billingType: "Internação" },
  billingItems: [
    { number: 10, guideNumber: 295, providerId: 5, provider: "Hospital A" },
    { number: 20, guideNumber: 295, providerId: 6, provider: "Hospital B" },
  ],
  billingTransactionId: 100,
  isReadOnly: true,
  isTotalDiscounted: false,
  itemDiscounts: {},
  onDiscountItemAction: vi.fn(),
  onSelectOccurrenceItem: vi.fn(),
};
async function renderedProps() {
  await screen.findByTestId("tab");
  return mocks.renderTab.mock.calls.at(-1)[1];
}
beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe("AuditAccountTabContent", () => {
  it.each(emptyTabDefinitions)(
    "mostra a mensagem vazia específica da aba %s",
    (tab, overrides, message) => {
      render(<AuditAccountTabContent {...props} {...overrides} activeTab={tab} />);

      expect(screen.getByRole("status")).toHaveTextContent(message);
      expect(screen.queryByTestId("tab")).not.toBeInTheDocument();
    },
  );

  it.each(definitions)(
    "encaminha somente os itens de %s e preserva ações/permissões",
    async (tab) => {
      render(<AuditAccountTabContent {...props} activeTab={tab} />);
      const child = await renderedProps();
      expect(screen.getByTestId("tab")).toHaveTextContent(tab);
      expect(child.items.map((item) => item.id)).toEqual([tab]);
      expect(child.items[0]).toMatchObject({
        groupLabel: "Conta",
        admissionType: "Clínica",
        providers: [expect.objectContaining({ name: expect.stringMatching(/Hospital/) })],
      });
      expect(child.isReadOnly).toBe(true);
      expect(child.onDiscountItem).toBe(props.onDiscountItemAction);
      expect(child.onSelectOccurrenceItem).toBe(props.onSelectOccurrenceItem);
      expect(screen.queryByRole("region", { name: "Guias de autorização antecipada" })).toBeNull();
    },
  );

  it("agrupa conta geral por conta mesmo quando ambas têm a mesma guia", async () => {
    render(<AuditAccountTabContent {...props} activeTab="Conta geral" />);
    const child = await renderedProps();
    expect(child.items.map((item) => item.accountNumber)).toEqual(["10", "20"]);
    expect(child.items[0].guideItems.every((item) => item.accountNumber === 10)).toBe(true);
    expect(child.items[1].guideItems.every((item) => item.accountNumber === 20)).toBe(true);
    expect(child).not.toHaveProperty("advanceAuditData");
    expect(child).not.toHaveProperty("advanceAuditItemActions");
  });

  it("envia a análise e todas as contas para Guias, sem filtrar pela conta selecionada", async () => {
    render(<AuditAccountTabContent {...props} activeTab="Guias" />);
    const child = await renderedProps();
    expect(child.auditNumber).toBe(9885);
    expect(child.items).toBe(props.billingItems);
    expect(child).not.toHaveProperty("advanceGuides");
  });

  it("inclui somente itens glosados e preserva a aba de origem e o prestador", async () => {
    render(
      <AuditAccountTabContent
        {...props}
        activeTab="Itens glosados"
        itemDiscounts={{
          Materiais: { discountedQuantity: 1, reason: "Sem autorização", notes: "Parecer" },
        }}
      />,
    );
    const child = await renderedProps();
    expect(child.items).toEqual([
      expect.objectContaining({
        id: "Materiais",
        originTab: "Materiais",
        auditedValue: 50,
        finalQuantity: 1,
        providers: [{ code: "5", name: "Hospital A" }],
      }),
    ]);
  });

  it("carrega Honorários da análise sem depender da conta selecionada", async () => {
    const { rerender } = render(<AuditAccountTabContent {...props} activeTab="Honorários" />);
    expect(await renderedProps()).toMatchObject({
      transactionId: 100,
      billingItems: props.billingItems,
    });
    expect(mocks.renderTab.mock.calls.at(-1)[1]).not.toHaveProperty("accountNumber");
    rerender(
      <AuditAccountTabContent
        {...props}
        activeTab="Honorários"
        accountNumber={20}
        billingTransactionId={101}
      />,
    );
    expect(await renderedProps()).toMatchObject({ transactionId: 101 });
    expect(mocks.renderTab.mock.calls.at(-1)[1]).not.toHaveProperty("accountNumber");
  });

  it("renderiza auditoria antecipada e não mostra conteúdo para aba desconhecida", async () => {
    const { rerender } = render(<AuditAccountTabContent {...props} activeTab="Aud. antecipada" />);
    expect(await screen.findByTestId("tab")).toHaveTextContent("Aud. antecipada");
    expect(typeof (await renderedProps()).onSaveDecision).toBe("function");
    rerender(<AuditAccountTabContent {...props} activeTab="Desconhecida" />);
    expect(screen.queryByTestId("tab")).not.toBeInTheDocument();
  });
});
