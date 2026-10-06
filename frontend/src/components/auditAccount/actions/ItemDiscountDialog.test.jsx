import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ItemDiscountDialog from "./ItemDiscountDialog";

afterEach(() => cleanup());
const item = {
  billedQuantity: 2,
  unitValue: 10,
  currentValue: 20,
  discountReason: "Motivo",
  discountNotes: "Parecer",
};

describe("ItemDiscountDialog", () => {
  it("rejeita quantidade maior que a faturada e permite corrigir para glosa parcial", () => {
    const onConfirm = vi.fn();
    render(<ItemDiscountDialog item={item} onConfirm={onConfirm} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Quantidade item glosa"), { target: { value: "3" } });
    expect(screen.getByText(/não pode ser maior/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Confirmar Glosa Item" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Quantidade item glosa"), { target: { value: "1" } });
    expect(screen.queryByText(/não pode ser maior/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Quantidade autorizada")).toHaveValue("1");
    expect(screen.getByLabelText("Valor final")).toHaveValue("R$\u00a010,00");
    fireEvent.click(screen.getByRole("button", { name: "Confirmar Glosa Item" }));
    expect(onConfirm).toHaveBeenCalledWith({
      reason: "Motivo",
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
});
