import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import BulkItemDiscountDialog from "./BulkItemDiscountDialog";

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

describe("BulkItemDiscountDialog", () => {
  it("permite confirmar sem justificativa quando ambos os motivos dispensam parecer", async () => {
    const onConfirm = vi.fn();
    render(<BulkItemDiscountDialog itemCount={2} onClose={vi.fn()} onConfirm={onConfirm} />);

    await screen.findByRole("option", { name: "Motivo" });
    const confirm = screen.getByRole("button", { name: "Confirmar Glosa dos Itens" });
    fireEvent.change(screen.getByRole("combobox", { name: /Motivo da glosa/ }), {
      target: { value: "M01" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Abrir lista de motivos TISS" }));
    const listbox = await screen.findByRole("listbox", { name: "Motivos TISS disponíveis" });
    fireEvent.click(within(listbox).getByRole("option"));
    expect(confirm).toBeEnabled();

    fireEvent.click(confirm);

    expect(onConfirm).toHaveBeenCalledWith({
      reason: "M01",
      reasonDescription: "Motivo",
      motiveType: "N",
      tissReasonSequence: 105,
      tissReasonCode: "1005",
      tissReasonDescription: "Atendimento anterior à inclusão",
      notes: "",
    });
  });

  it("exige justificativa quando o motivo TISS obriga parecer", async () => {
    mocks.getAuditTissGlosaReasons.mockResolvedValueOnce([
      {
        sequence: 105,
        code: "1005",
        description: "Atendimento anterior à inclusão",
        requiresOpinion: true,
      },
    ]);
    const onConfirm = vi.fn();
    render(<BulkItemDiscountDialog itemCount={2} onClose={vi.fn()} onConfirm={onConfirm} />);

    await screen.findByRole("option", { name: "Motivo" });
    fireEvent.change(screen.getByRole("combobox", { name: /Motivo da glosa/ }), {
      target: { value: "M01" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Abrir lista de motivos TISS" }));
    const listbox = await screen.findByRole("listbox", { name: "Motivos TISS disponíveis" });
    fireEvent.click(within(listbox).getByRole("option"));

    const confirm = screen.getByRole("button", { name: "Confirmar Glosa dos Itens" });
    expect(screen.getByLabelText(/Justificativa/)).toHaveAttribute("aria-required", "true");
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Justificativa/), {
      target: { value: "Análise do item" },
    });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ notes: "Análise do item" }));
  });
});
