import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import TotalDiscountDialog from "./TotalDiscountDialog";

const mocks = vi.hoisted(() => ({ getAuditDiscountReasons: vi.fn() }));

vi.mock("../../../../../services/audit/discounts/auditDiscountReasonsService", () => ({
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
});
