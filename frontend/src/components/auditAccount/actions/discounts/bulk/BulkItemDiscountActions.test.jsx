import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import BulkItemDiscountActions from "./BulkItemDiscountActions";

vi.mock("./BulkItemDiscountDialog", () => ({
  default: ({ onClose, onConfirm }) => (
    <div role="dialog" aria-label="Glosa dos itens selecionados">
      <button type="button" onClick={onClose}>
        Cancelar lote
      </button>
      <button
        type="button"
        onClick={() => onConfirm({ reasonDescription: "Motivo", notes: "Justificativa" })}
      >
        Confirmar lote
      </button>
    </div>
  ),
}));

afterEach(cleanup);

describe("BulkItemDiscountActions", () => {
  it("abre a glosa do lote e delega a confirmação", () => {
    const onApplyDiscount = vi.fn();
    render(
      <BulkItemDiscountActions
        itemCount={2}
        revertibleItemCount={1}
        onApplyDiscount={onApplyDiscount}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Glosar selecionados (2)" }));
    expect(screen.getByRole("dialog", { name: "Glosa dos itens selecionados" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar lote" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(onApplyDiscount).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Glosar selecionados (2)" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar lote" }));

    expect(onApplyDiscount).toHaveBeenCalledWith({
      reasonDescription: "Motivo",
      notes: "Justificativa",
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("delega a reversão e desabilita ações quando a conferência está ocupada", () => {
    const onRevertDiscount = vi.fn();
    const { rerender } = render(
      <BulkItemDiscountActions revertibleItemCount={2} onRevertDiscount={onRevertDiscount} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Reverter glosas selecionadas (2)" }));
    expect(onRevertDiscount).toHaveBeenCalledOnce();

    rerender(
      <BulkItemDiscountActions
        itemCount={1}
        revertibleItemCount={1}
        itemChecklist={{ isUpdating: true }}
      />,
    );
    expect(screen.getByRole("button", { name: "Glosar selecionados (1)" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Reverter glosas selecionadas (1)" })).toBeDisabled();
  });
});
