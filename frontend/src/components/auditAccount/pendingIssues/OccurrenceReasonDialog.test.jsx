import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import OccurrenceReasonDialog from "./OccurrenceReasonDialog";
import { getAuditDiscountReasons } from "../../../services/audit/discounts/auditDiscountReasonsService";

vi.mock("../../../services/audit/discounts/auditDiscountReasonsService", () => ({
  getAuditDiscountReasons: vi.fn(),
}));

describe("OccurrenceReasonDialog", () => {
  afterEach(() => vi.clearAllMocks());

  it("carrega motivo e parecer de glosa uma única vez", async () => {
    getAuditDiscountReasons.mockResolvedValue([
      { id: "21", description: "Cobrança indevida", opinion: "Cobrança sem respaldo." },
    ]);
    const onConfirm = vi.fn();
    render(
      <OccurrenceReasonDialog
        title="Glosar"
        motiveType="N"
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    const reason = await screen.findByLabelText("Motivo da glosa");
    fireEvent.change(reason, { target: { value: "21" } });
    expect(screen.getByLabelText("Parecer")).toHaveValue("Cobrança sem respaldo.");
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));

    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ reason: "21", opinion: "Cobrança sem respaldo." }),
    );
    expect(getAuditDiscountReasons).toHaveBeenCalledWith("N");
  });

  it("recebe o tipo de motivo de liberação", async () => {
    getAuditDiscountReasons.mockResolvedValue([]);
    render(
      <OccurrenceReasonDialog
        title="Liberar Item"
        motiveType="S"
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    await screen.findByRole("dialog", { name: "Liberar Item" });
    expect(getAuditDiscountReasons).toHaveBeenCalledWith("S");
  });
});
