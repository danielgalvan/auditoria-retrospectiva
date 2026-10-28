import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
        revertibleItemCount={0}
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

  it("fecha a janela assim que o servidor aceita o lote para processamento", async () => {
    const onApplyDiscount = vi.fn().mockResolvedValue({
      accepted: true,
      operationId: "op-1",
      status: "queued",
      total: 2,
    });
    render(
      <BulkItemDiscountActions
        itemCount={2}
        revertibleItemCount={0}
        onApplyDiscount={onApplyDiscount}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Glosar selecionados (2)" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar lote" }));

    await waitFor(() => {
      expect(onApplyDiscount).toHaveBeenCalledOnce();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("prioriza a reversão de itens sem quantidade pendente e desabilita as ações durante a conferência", async () => {
    const onRevertDiscount = vi.fn();
    const { rerender } = render(
      <BulkItemDiscountActions
        itemCount={0}
        revertibleItemCount={2}
        onRevertDiscount={onRevertDiscount}
      />,
    );

    expect(screen.queryByRole("button", { name: "Glosar selecionados (2)" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Reverter glosas selecionadas (2)" }));
    await waitFor(() => expect(onRevertDiscount).toHaveBeenCalledOnce());

    rerender(
      <BulkItemDiscountActions
        itemCount={1}
        revertibleItemCount={0}
        itemChecklist={{ isUpdating: true }}
      />,
    );
    expect(screen.getByRole("button", { name: "Glosar selecionados (1)" })).toBeDisabled();

    rerender(
      <BulkItemDiscountActions
        itemCount={0}
        revertibleItemCount={1}
        itemChecklist={{ isUpdating: true }}
      />,
    );
    expect(screen.queryByRole("button", { name: "Glosar selecionados (1)" })).toBeNull();
    expect(screen.getByRole("button", { name: "Reverter glosas selecionadas (1)" })).toBeDisabled();
  });
});
