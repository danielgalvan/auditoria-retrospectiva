import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import InternalAuditMessageDetail from "./InternalAuditMessageDetail";

afterEach(() => cleanup());

describe("InternalAuditMessageDetail", () => {
  it("salva somente quando a mensagem tem conteúdo", () => {
    const onSave = vi.fn();
    render(
      <InternalAuditMessageDetail
        message={{ sequence: null, message: "" }}
        onSave={onSave}
        onClose={vi.fn()}
      />,
    );
    const saveButton = screen.getByRole("button", { name: "Salvar" });
    expect(saveButton).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Mensagem"), { target: { value: "Nova mensagem" } });
    fireEvent.click(saveButton);
    expect(onSave).toHaveBeenCalledWith("Nova mensagem");
  });

  it("abre um rascunho existente para edição", () => {
    render(
      <InternalAuditMessageDetail
        message={{ sequence: 1, message: "Texto existente" }}
        onSave={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText("Editar rascunho")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Texto existente")).toBeInTheDocument();
  });

  it("avisa que editar uma liberada cria uma nova versão em rascunho", () => {
    const onSave = vi.fn();
    render(
      <InternalAuditMessageDetail
        message={{ sequence: 2, message: "Texto liberado", released: true }}
        onSave={onSave}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("Criar nova versão")).toBeInTheDocument();
    expect(screen.getByText(/mensagem atual ficará cancelada/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Salvar como rascunho" }));
    expect(onSave).toHaveBeenCalledWith("Texto liberado");
  });

  it("permite visualizar uma mensagem sem oferecer edição ou salvamento", () => {
    const onSave = vi.fn();
    const onClose = vi.fn();
    render(
      <InternalAuditMessageDetail
        message={{ sequence: 3, message: "Mensagem para leitura", released: true }}
        onSave={onSave}
        onClose={onClose}
        isReadOnly
        isViewOnly
      />,
    );

    expect(screen.getByText("Visualizar mensagem")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Mensagem" })).toHaveAttribute(
      "aria-readonly",
      "true",
    );
    expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("permite confirmar a leitura somente no detalhe aberto", () => {
    const onConfirmRead = vi.fn();
    render(
      <InternalAuditMessageDetail
        message={{
          sequence: 4,
          message: "Mensagem pendente",
          released: true,
          canConfirmRead: true,
        }}
        onSave={vi.fn()}
        onClose={vi.fn()}
        onConfirmRead={onConfirmRead}
        isReadOnly
        isViewOnly
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Confirmar leitura" }));

    expect(onConfirmRead).toHaveBeenCalledOnce();
  });

  it("informa quando a leitura já foi confirmada no detalhe", () => {
    render(
      <InternalAuditMessageDetail
        message={{ sequence: 4, message: "Mensagem lida", released: true, readConfirmed: true }}
        onSave={vi.fn()}
        onClose={vi.fn()}
        isReadOnly
        isViewOnly
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Leitura confirmada.");
    expect(screen.queryByRole("button", { name: "Confirmar leitura" })).toBeNull();
  });

  it("identifica a leitura compartilhada do grupo", () => {
    render(
      <InternalAuditMessageDetail
        message={{
          sequence: 5,
          message: "Mensagem lida pelo grupo",
          released: true,
          readConfirmed: true,
          groupRecipientCount: 2,
        }}
        onSave={vi.fn()}
        onClose={vi.fn()}
        isViewOnly
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Leitura confirmada pelo grupo.");
  });
});
