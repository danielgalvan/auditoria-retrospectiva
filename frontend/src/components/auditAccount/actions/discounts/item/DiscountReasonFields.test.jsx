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

  it("mostra o motivo TISS antes do motivo da glosa", () => {
    const { container } = render(
      <DiscountReasonFields
        reason=""
        notes=""
        reasons={[]}
        onReasonChange={vi.fn()}
        onNotesChange={vi.fn()}
        loadError=""
        showTissReasonPicker
        tissReasons={[]}
        onTissReasonChange={vi.fn()}
      />,
    );

    const labels = Array.from(container.querySelectorAll("label"));
    expect(labels[0]).toHaveTextContent("Motivo TISS");
    expect(labels[1]).toHaveTextContent("Motivo da glosa");
    expect(labels[0].querySelector(".discount-dialog__required-indicator")).toHaveTextContent("*");
    expect(labels[1].querySelector(".discount-dialog__required-indicator")).toHaveTextContent("*");
    expect(labels[1].querySelector("select")).toHaveAttribute("aria-required", "true");
  });
});
