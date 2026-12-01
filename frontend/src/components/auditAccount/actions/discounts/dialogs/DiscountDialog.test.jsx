import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import DiscountDialog from "./DiscountDialog";

describe("DiscountDialog", () => {
  it("exibe a decisão escolhida e encaminha os comandos do rodapé", () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();
    render(
      <DiscountDialog
        title="Glosa dos itens selecionados"
        onClose={onClose}
        onConfirm={onConfirm}
        confirmLabel="Confirmar glosa"
      >
        <p>Os itens selecionados serão glosados.</p>
      </DiscountDialog>,
    );

    expect(screen.getByRole("dialog", { name: "Glosa dos itens selecionados" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar glosa" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
  });
});
