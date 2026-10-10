import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import DiscountReasonFields from "./DiscountReasonFields";

describe("DiscountReasonFields", () => {
  it("expõe os motivos carregados e preenche o parecer selecionado no estado pai", () => {
    const onReasonChange = vi.fn();
    const onNotesChange = vi.fn();
    render(
      <DiscountReasonFields
        reason=""
        notes=""
        reasons={[{ id: "4", description: "Conta sem cobertura", opinion: "Sem cobertura." }]}
        onReasonChange={onReasonChange}
        onNotesChange={onNotesChange}
        loadError=""
      />,
    );

    fireEvent.change(screen.getByLabelText("Motivo da glosa"), { target: { value: "4" } });
    fireEvent.change(screen.getByLabelText("Parecer"), { target: { value: "Sem cobertura." } });

    expect(onReasonChange).toHaveBeenCalledWith("4");
    expect(onNotesChange).toHaveBeenCalledWith("Sem cobertura.");
  });
});
