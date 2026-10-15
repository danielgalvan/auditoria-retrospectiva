import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

afterEach(cleanup);

beforeEach(() => {
  mocks.getAuditDiscountReasons.mockResolvedValue([
    { id: "M01", description: "Motivo", opinion: "", requiresOpinion: false },
  ]);
  mocks.getAuditTissGlosaReasons.mockResolvedValue([
    { sequence: 105, code: "1005", description: "Atendimento anterior à inclusão" },
  ]);
});

describe("TotalDiscountDialog", () => {
  it("exige os dois motivos e envia os dados TISS na confirmação", async () => {
    const onConfirm = vi.fn();
    render(<TotalDiscountDialog onClose={vi.fn()} onConfirm={onConfirm} />);

    await screen.findByRole("option", { name: "Motivo" });
    const confirm = screen.getByRole("button", { name: "Confirmar Glosa Total" });
    expect(confirm).toBeDisabled();

    fireEvent.change(screen.getByRole("combobox", { name: /Motivo da glosa/ }), {
      target: { value: "M01" },
    });
    expect(confirm).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Abrir lista de motivos TISS" }));
    const listbox = await screen.findByRole("listbox", { name: "Motivos TISS disponíveis" });
    fireEvent.click(within(listbox).getByRole("option"));

    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledWith({
      reason: "M01",
      reasonDescription: "Motivo",
      tissReasonSequence: 105,
      tissReasonCode: "1005",
      tissReasonDescription: "Atendimento anterior à inclusão",
      notes: "",
    });
  });

  it("exige parecer quando o motivo interno da glosa obriga parecer", async () => {
    mocks.getAuditDiscountReasons.mockResolvedValueOnce([
      { id: "M01", description: "Motivo", opinion: "", requiresOpinion: true },
    ]);
    const onConfirm = vi.fn();
    render(<TotalDiscountDialog onClose={vi.fn()} onConfirm={onConfirm} />);

    await screen.findByRole("option", { name: "Motivo" });
    fireEvent.change(screen.getByRole("combobox", { name: /Motivo da glosa/ }), {
      target: { value: "M01" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Abrir lista de motivos TISS" }));
    const listbox = await screen.findByRole("listbox", { name: "Motivos TISS disponíveis" });
    fireEvent.click(within(listbox).getByRole("option"));

    expect(screen.getByLabelText(/Justificativa/)).toHaveAttribute("aria-required", "true");
    expect(screen.getByRole("button", { name: "Confirmar Glosa Total" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Justificativa/), {
      target: { value: "Parecer obrigatório" },
    });
    expect(screen.getByRole("button", { name: "Confirmar Glosa Total" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar Glosa Total" }));
    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ notes: "Parecer obrigatório" }),
    );
  });
});
