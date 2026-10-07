import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import ItemDiscountDialog from "./ItemDiscountDialog";
import TotalDiscountDialog from "./TotalDiscountDialog";

const mocks = vi.hoisted(() => ({ getAuditDiscountReasons: vi.fn() }));

vi.mock("../../../services/auditDiscountReasonsService", () => ({
  getAuditDiscountReasons: mocks.getAuditDiscountReasons,
}));

describe("DiscountDialog", () => {
  it("mantém os comandos e acessibilidade da glosa total no AppDialog", async () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();
    mocks.getAuditDiscountReasons.mockResolvedValue([
      {
        id: "M02",
        description: "Motivo teste",
        opinion: "Parecer padrão",
        requiresOpinion: true,
      },
    ]);
    render(<TotalDiscountDialog onClose={onClose} onConfirm={onConfirm} />);

    expect(screen.getByRole("dialog", { name: "Glosa Total" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirmar Glosa Total" })).toBeDisabled();

    fireEvent.change(await screen.findByRole("combobox", { name: "Motivo da glosa" }), {
      target: { value: "M02" },
    });
    const justification = screen.getByLabelText(/Justificativa/);
    expect(justification).toHaveValue("Parecer padrão");
    expect(screen.getByRole("button", { name: "Confirmar Glosa Total" })).toBeEnabled();

    fireEvent.change(justification, { target: { value: "" } });
    expect(screen.getByRole("button", { name: "Confirmar Glosa Total" })).toBeDisabled();
    fireEvent.change(justification, {
      target: { value: "Parecer teste" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar Glosa Total" }));

    expect(onConfirm).toHaveBeenCalledWith({
      reason: "M02",
      reasonDescription: "Motivo teste",
      notes: "Parecer teste",
    });
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("mantém os campos e o comando de confirmação da glosa individual", () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();
    render(
      <ItemDiscountDialog
        item={{ billedQuantity: 2, unitValue: "R$ 10,00", currentValue: "R$ 20,00" }}
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByRole("dialog", { name: "Glosa Item" })).toBeInTheDocument();
    expect(screen.getByLabelText("Valor total item")).toHaveValue("R$\u00a020,00");
    expect(screen.getByRole("button", { name: "Confirmar Glosa Item" })).toBeDisabled();
  });
});
