import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import InternalAuditMessageDetail from "./InternalAuditMessageDetail";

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
});
