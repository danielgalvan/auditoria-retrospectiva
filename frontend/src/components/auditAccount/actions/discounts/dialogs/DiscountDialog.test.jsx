import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import TotalDiscountDialog from "./TotalDiscountDialog";

const mocks = vi.hoisted(() => ({
  getAuditDiscountReasons: vi.fn(),
  getAuditTissGlosaReasons: vi.fn(),
}));

vi.mock("../../../../../services/audit/discounts/auditDiscountReasonsService", () => ({
  getAuditDiscountReasons: mocks.getAuditDiscountReasons,
}));
vi.mock("../../../../../services/audit/discounts/auditTissGlosaReasonsService", () => ({
  getAuditTissGlosaReasons: mocks.getAuditTissGlosaReasons,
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
    mocks.getAuditTissGlosaReasons.mockResolvedValue([
      { sequence: 105, code: "1005", description: "Atendimento anterior à inclusão" },
    ]);
    render(<TotalDiscountDialog onClose={onClose} onConfirm={onConfirm} />);

    expect(screen.getByRole("dialog", { name: "Glosa Total" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirmar Glosa Total" })).toBeDisabled();

    fireEvent.change(await screen.findByRole("combobox", { name: "Motivo da glosa" }), {
      target: { value: "M02" },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Abrir lista de motivos TISS" }));
    const listbox = await screen.findByRole("listbox", { name: "Motivos TISS disponíveis" });
    fireEvent.click(within(listbox).getByRole("option", { name: /1005/ }));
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
      tissReasonSequence: 105,
      tissReasonCode: "1005",
      tissReasonDescription: "Atendimento anterior à inclusão",
      notes: "Parecer teste",
    });
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
