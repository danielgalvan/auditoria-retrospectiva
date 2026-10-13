import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ItemDiscountDialog from "./ItemDiscountDialog";
import { InterfaceConfigurationContext } from "../../../../../contexts/interfaceConfiguration";

const mocks = vi.hoisted(() => ({ getAuditDiscountReasons: vi.fn() }));

vi.mock("../../../../../services/audit/discounts/auditDiscountReasonsService", () => ({
  getAuditDiscountReasons: mocks.getAuditDiscountReasons,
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
});

const item = {
  billedQuantity: 2,
  unitValue: 10,
  currentValue: 20,
  discountReason: "Motivo",
  discountNotes: "Parecer",
};

describe("ItemDiscountDialog", () => {
  it("rejeita quantidade maior que a faturada e permite corrigir para glosa parcial", async () => {
    const onConfirm = vi.fn();
    render(<ItemDiscountDialog item={item} onConfirm={onConfirm} onClose={vi.fn()} />);
    await screen.findByRole("option", { name: "Motivo" });
    fireEvent.change(screen.getByLabelText("Quantidade item glosa"), { target: { value: "3" } });
    expect(screen.getByText(/não pode ser maior/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Confirmar Glosa Item" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Quantidade item glosa"), { target: { value: "1" } });
    expect(screen.queryByText(/não pode ser maior/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Quantidade autorizada")).toHaveValue("1");
    expect(screen.getByLabelText("Valor final")).toHaveValue("R$\u00a010,00");
    expect(screen.getByLabelText("Justificativa")).toHaveAttribute("aria-required", "true");
    expect(screen.getByLabelText("Justificativa").parentElement).not.toHaveTextContent(
      "obrigatório",
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirmar Glosa Item" }));
    expect(onConfirm).toHaveBeenCalledWith({
      reason: "M01",
      reasonDescription: "Motivo",
      notes: "Parecer",
      discountedQuantity: 1,
    });
  });

  it("glosa o valor total do item e limpa a quantidade quando desmarca glosa total", () => {
    render(
      <ItemDiscountDialog
        item={{ ...item, currentValue: 19 }}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Glosa total item" }));
    expect(screen.getByLabelText("Quantidade item glosa")).toHaveValue(2);
    expect(screen.getByLabelText("Quantidade item glosa")).toHaveAttribute("readonly");
    expect(screen.getByLabelText("Valor glosa total")).toHaveValue("R$\u00a019,00");
    expect(screen.getByLabelText("Valor final")).toHaveValue("R$\u00a00,00");
    fireEvent.click(screen.getByRole("checkbox", { name: "Glosa total item" }));
    expect(screen.getByLabelText("Quantidade item glosa")).toHaveValue(null);
    expect(screen.getByRole("button", { name: "Confirmar Glosa Item" })).toBeDisabled();
  });

  it("não aceita motivo preenchido apenas com espaços", () => {
    render(
      <ItemDiscountDialog
        item={{ ...item, discountReason: "   ", discountedItemQuantity: 1 }}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Confirmar Glosa Item" })).toBeDisabled();
  });

  it("oculta campos monetários sem ocultar as quantidades", () => {
    render(
      <InterfaceConfigurationContext.Provider value={{ showAuditValues: false, loading: false }}>
        <ItemDiscountDialog item={item} onConfirm={vi.fn()} onClose={vi.fn()} />
      </InterfaceConfigurationContext.Provider>,
    );

    expect(screen.getByLabelText("Quantidade total item")).toHaveValue("2");
    expect(screen.getByLabelText("Quantidade item glosa")).toBeInTheDocument();
    expect(screen.getByLabelText("Quantidade autorizada")).toHaveValue("2");
    expect(screen.queryByLabelText("Valor total item")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Valor glosa total")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Valor final")).not.toBeInTheDocument();
  });
});
