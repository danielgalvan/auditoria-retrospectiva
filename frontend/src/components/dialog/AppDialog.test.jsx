import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AppDialog from "./AppDialog";

afterEach(cleanup);

describe("AppDialog", () => {
  it("associa título, conteúdo, rodapé e botão de fechar", () => {
    const onClose = vi.fn();
    render(
      <AppDialog title="Anexos" footer={<button>Salvar</button>} onClose={onClose}>
        Conteúdo do diálogo
      </AppDialog>,
    );

    expect(screen.getByRole("dialog", { name: "Anexos" })).toHaveAttribute("aria-modal", "true");
    expect(screen.getByText("Conteúdo do diálogo")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar diálogo" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("permite omitir o rodapé e trocar papel e rótulo do botão", () => {
    const onClose = vi.fn();
    const { container } = render(
      <AppDialog
        title="Confirmação"
        dialogRole="alertdialog"
        closeLabel="Cancelar"
        onClose={onClose}
      >
        Deseja continuar?
      </AppDialog>,
    );

    expect(screen.getByRole("alertdialog", { name: "Confirmação" })).toBeInTheDocument();
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
    fireEvent.mouseDown(container.querySelector(".app-dialog"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.mouseDown(container.querySelector(".app-dialog-backdrop"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("permite ocultar o botão do cabeçalho sem afetar o rodapé", () => {
    render(
      <AppDialog
        title="Anexos"
        onClose={vi.fn()}
        showCloseButton={false}
        footer={<button>Fechar</button>}
      >
        Conteúdo do diálogo
      </AppDialog>,
    );

    expect(screen.queryByRole("button", { name: "Fechar diálogo" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fechar" })).toBeVisible();
  });

  it("mostra uma ação opcional ao lado do título", () => {
    render(
      <AppDialog title="Protocolo" headerAction={<button>Visualizar anexo</button>}>
        Conteúdo do diálogo
      </AppDialog>,
    );

    expect(screen.getByRole("button", { name: "Visualizar anexo" })).toBeVisible();
    expect(screen.getByRole("dialog").querySelector(".app-dialog-header-action")).toContainElement(
      screen.getByRole("button", { name: "Visualizar anexo" }),
    );
  });
});
