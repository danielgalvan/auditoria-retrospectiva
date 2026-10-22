import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import ItemDiscountDialog from "./ItemDiscountDialog";
import { InterfaceConfigurationContext } from "../../../../../contexts/interfaceConfiguration";

const mocks = vi.hoisted(() => ({
  getAuditDiscountReasons: vi.fn(),
  getAuditTissGlosaReasons: vi.fn(),
  getAuditOccurrences: vi.fn(),
  addTissGlosaToBillingItem: vi.fn(),
}));

vi.mock("../../../../../services/audit/discounts/auditDiscountReasonsService", () => ({
  getAuditDiscountReasons: mocks.getAuditDiscountReasons,
}));

vi.mock("../../../../../services/audit/discounts/auditTissGlosaReasonsService", () => ({
  getAuditTissGlosaReasons: mocks.getAuditTissGlosaReasons,
}));
vi.mock("../../../../../services/audit/observations/auditOccurrencesService", () => ({
  getAuditOccurrences: mocks.getAuditOccurrences,
}));
vi.mock("../../../../../services/audit/items/billingItemsService", async (importOriginal) => ({
  ...(await importOriginal()),
  addTissGlosaToBillingItem: mocks.addTissGlosaToBillingItem,
}));

afterEach(() => cleanup());

beforeEach(() => {
  mocks.getAuditDiscountReasons.mockResolvedValue([
    {
      id: "M01",
      description: "Motivo",
      opinion: "Parecer padrão",
      requiresOpinion: false,
    },
  ]);
  mocks.getAuditTissGlosaReasons.mockResolvedValue([
    { sequence: 105, code: "1005", description: "Atendimento anterior à inclusão" },
  ]);
  mocks.getAuditOccurrences.mockResolvedValue({ occurrences: [] });
  mocks.addTissGlosaToBillingItem.mockResolvedValue({ occurrences: [] });
});

const item = {
  billedQuantity: 2,
  unitValue: 10,
  currentValue: 20,
  discountReason: "Motivo",
  discountNotes: "Parecer",
};

function renderItemDiscountDialog(props, configuration = {}) {
  return render(
    <InterfaceConfigurationContext.Provider
      value={{
        showAuditValues: true,
        discountQuantityInput: "discounted",
        defaultReleaseMotiveId: "",
        defaultGlosaMotiveId: "",
        loading: false,
        ...configuration,
      }}
    >
      <ItemDiscountDialog {...props} />
    </InterfaceConfigurationContext.Provider>,
  );
}

describe("ItemDiscountDialog", () => {
  it("rejeita quantidade maior que a faturada e permite corrigir para glosa parcial", async () => {
    const onConfirm = vi.fn();
    renderItemDiscountDialog({ item, onConfirm, onClose: vi.fn() });
    await screen.findByRole("option", { name: "Motivo" });
    await screen.findByRole("combobox", { name: "Buscar motivo TISS" });
    fireEvent.click(screen.getByRole("button", { name: "Abrir lista de motivos TISS" }));
    const tissListbox = await screen.findByRole("listbox", { name: "Motivos TISS disponíveis" });
    fireEvent.click(within(tissListbox).getByRole("option"));
    fireEvent.change(screen.getByLabelText("Quantidade glosada"), { target: { value: "3" } });
    expect(
      screen.getByText(/quantidade glosada deve estar entre zero e a quantidade apresentada/i),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Confirmar glosa" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Quantidade glosada"), { target: { value: "1" } });
    expect(
      screen.queryByText(/quantidade glosada deve estar entre zero e a quantidade apresentada/i),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText("Quantidade liberada")).toHaveValue("1");
    expect(screen.getByLabelText("Valor final")).toHaveValue("R$\u00a010,00");
    expect(screen.getByLabelText("Justificativa")).toHaveAttribute("aria-required", "false");
    expect(screen.getByLabelText("Justificativa").parentElement).not.toHaveTextContent(
      "obrigatório",
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirmar glosa" }));
    expect(onConfirm).toHaveBeenCalledWith({
      reason: "M01",
      reasonDescription: "Motivo",
      notes: "Parecer",
      motiveType: "N",
      discountedQuantity: 1,
      releasedQuantity: 1,
    });
  });

  it("permite confirmar sem adicionar motivo TISS", async () => {
    const onConfirm = vi.fn();
    renderItemDiscountDialog({
      item: { ...item, discountedItemQuantity: 1 },
      onConfirm,
      onClose: vi.fn(),
    });

    await screen.findByRole("option", { name: "Motivo" });
    expect(screen.getByRole("button", { name: "Confirmar glosa" })).toBeEnabled();
    expect(screen.getByRole("combobox", { name: "Buscar motivo TISS" })).toHaveAttribute(
      "aria-required",
      "false",
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirmar glosa" }));
    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ reason: "M01", discountedQuantity: 1 }),
    );
  });

  it("não exige justificativa conforme a parametrização do motivo TISS", async () => {
    mocks.getAuditTissGlosaReasons.mockResolvedValueOnce([
      {
        sequence: 105,
        code: "1005",
        description: "Atendimento anterior à inclusão",
        requiresOpinion: true,
      },
    ]);
    const onConfirm = vi.fn();
    renderItemDiscountDialog({
      item: { ...item, discountNotes: "", discountedItemQuantity: 1 },
      onConfirm,
      onClose: vi.fn(),
    });

    await screen.findByRole("option", { name: "Motivo" });
    fireEvent.click(screen.getByRole("button", { name: "Abrir lista de motivos TISS" }));
    const listbox = await screen.findByRole("listbox", { name: "Motivos TISS disponíveis" });
    fireEvent.click(within(listbox).getByRole("option"));

    expect(screen.getByRole("button", { name: "Confirmar glosa" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar glosa" }));
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ notes: "" }));
  });

  it("adiciona uma glosa TISS individualmente e atualiza a lista do item", async () => {
    const itemWithContext = {
      ...item,
      accountNumber: 13470,
      procedureAccountId: "62442",
      procedureParticipantId: "990",
    };
    mocks.addTissGlosaToBillingItem.mockResolvedValueOnce({
      occurrences: [
        {
          id: "glosa-1",
          type: "Glosa",
          code: "1005",
          description: "Atendimento anterior à inclusão",
          active: true,
          procedureAccountId: "62442",
          procedureParticipantId: "990",
        },
      ],
    });

    renderItemDiscountDialog({
      item: itemWithContext,
      auditNumber: "9741",
      transactionId: "9001",
      onConfirm: vi.fn(),
      onClose: vi.fn(),
    });

    await screen.findByText("Nenhuma glosa cadastrada para este item.");
    fireEvent.click(screen.getByRole("button", { name: "Abrir lista de motivos TISS" }));
    const listbox = await screen.findByRole("listbox", { name: "Motivos TISS disponíveis" });
    fireEvent.click(within(listbox).getByRole("option", { name: /1005/ }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar glosa TISS" }));

    await waitFor(() =>
      expect(mocks.addTissGlosaToBillingItem).toHaveBeenCalledWith(
        "9741",
        "9001",
        itemWithContext,
        105,
      ),
    );
    expect(await screen.findByText("Atendimento anterior à inclusão")).toBeInTheDocument();
  });

  it("glosa o valor total do item e limpa a quantidade quando desmarca glosa total", async () => {
    renderItemDiscountDialog({
      item: { ...item, currentValue: 19 },
      onConfirm: vi.fn(),
      onClose: vi.fn(),
    });

    await screen.findByRole("option", { name: "Motivo" });
    expect(screen.getByRole("checkbox", { name: "Glosar o item por completo" })).toBeChecked();
    expect(screen.getByLabelText("Quantidade glosada")).toHaveValue(2);
    expect(screen.getByLabelText("Quantidade glosada")).toHaveAttribute("readonly");
    expect(screen.getByLabelText("Valor glosa total")).toHaveValue("R$\u00a019,00");
    expect(screen.getByLabelText("Valor final")).toHaveValue("R$\u00a00,00");
    fireEvent.click(screen.getByRole("checkbox", { name: "Glosar o item por completo" }));
    expect(screen.getByLabelText("Quantidade glosada")).toHaveValue(null);
    expect(screen.getByRole("button", { name: "Confirmar glosa" })).toBeDisabled();
  });

  it("não aceita motivo preenchido apenas com espaços", () => {
    renderItemDiscountDialog({
      item: { ...item, discountReason: "   ", discountedItemQuantity: 1 },
      onConfirm: vi.fn(),
      onClose: vi.fn(),
    });
    expect(screen.getByRole("button", { name: "Confirmar glosa" })).toBeDisabled();
  });

  it("oculta campos monetários sem ocultar as quantidades", () => {
    renderItemDiscountDialog(
      { item, onConfirm: vi.fn(), onClose: vi.fn() },
      { showAuditValues: false },
    );

    expect(screen.getByLabelText("Quantidade apresentada")).toHaveValue("2");
    expect(screen.getByLabelText("Quantidade glosada")).toBeInTheDocument();
    expect(screen.getByLabelText("Quantidade liberada")).toHaveValue("0");
    expect(screen.queryByLabelText("Valor total item")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Valor glosa total")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Valor final")).not.toBeInTheDocument();
  });

  it("permite informar a quantidade liberada e calcula a quantidade glosada", async () => {
    const onConfirm = vi.fn();
    render(
      <InterfaceConfigurationContext.Provider
        value={{ showAuditValues: true, loading: false, discountQuantityInput: "released" }}
      >
        <ItemDiscountDialog item={item} onConfirm={onConfirm} onClose={vi.fn()} />
      </InterfaceConfigurationContext.Provider>,
    );

    await screen.findByRole("option", { name: "Motivo" });
    fireEvent.click(screen.getByRole("button", { name: "Abrir lista de motivos TISS" }));
    const tissListbox = await screen.findByRole("listbox", { name: "Motivos TISS disponíveis" });
    fireEvent.click(within(tissListbox).getByRole("option"));

    const releasedQuantity = screen.getByLabelText("Quantidade liberada");
    expect(releasedQuantity).toHaveValue(2);
    expect(releasedQuantity).not.toHaveAttribute("readonly");
    expect(screen.getByLabelText("Quantidade glosada")).toHaveValue("0");
    expect(screen.getByLabelText("Quantidade glosada")).toHaveAttribute("readonly");

    fireEvent.change(releasedQuantity, { target: { value: "1" } });

    expect(screen.getByLabelText("Quantidade liberada")).toHaveValue(1);
    expect(screen.getByLabelText("Quantidade glosada")).toHaveValue("1");
    expect(screen.getByLabelText("Valor glosa total")).toHaveValue("R$\u00a010,00");
    expect(screen.getByLabelText("Valor final")).toHaveValue("R$\u00a010,00");
    expect(screen.getByRole("button", { name: "Confirmar liberação" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Confirmar liberação" }));
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ discountedQuantity: 1 }));
  });

  it("rejeita quantidade liberada acima da apresentada e permite corrigir", async () => {
    render(
      <InterfaceConfigurationContext.Provider
        value={{ showAuditValues: true, loading: false, discountQuantityInput: "released" }}
      >
        <ItemDiscountDialog item={item} onConfirm={vi.fn()} onClose={vi.fn()} />
      </InterfaceConfigurationContext.Provider>,
    );

    await screen.findByRole("option", { name: "Motivo" });
    const releasedQuantity = screen.getByLabelText("Quantidade liberada");
    fireEvent.change(releasedQuantity, { target: { value: "3" } });

    expect(
      screen.getByText(/quantidade liberada deve estar entre zero e a quantidade apresentada/i),
    ).toBeVisible();
    expect(screen.getByLabelText("Quantidade liberada")).toHaveValue(null);
    expect(screen.getByLabelText("Quantidade glosada")).toHaveValue("0");

    fireEvent.change(screen.getByLabelText("Quantidade liberada"), {
      target: { value: "1" },
    });
    expect(screen.queryByText(/quantidade liberada deve estar/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Quantidade glosada")).toHaveValue("1");
  });

  it("marca glosa total quando a quantidade liberada é zero", async () => {
    render(
      <InterfaceConfigurationContext.Provider
        value={{ showAuditValues: true, loading: false, discountQuantityInput: "released" }}
      >
        <ItemDiscountDialog item={item} onConfirm={vi.fn()} onClose={vi.fn()} />
      </InterfaceConfigurationContext.Provider>,
    );

    await screen.findByRole("option", { name: "Motivo" });
    fireEvent.change(screen.getByLabelText("Quantidade liberada"), {
      target: { value: "0" },
    });

    expect(screen.getByLabelText("Quantidade glosada")).toHaveValue("2");
    expect(screen.getByLabelText("Valor glosa total")).toHaveValue("R$\u00a020,00");
    expect(screen.getByRole("checkbox", { name: "Glosar o item por completo" })).toBeChecked();
  });
});
